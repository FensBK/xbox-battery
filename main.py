import asyncio
import ctypes
import fcntl
import os
import re
import struct
import subprocess
import time
from pathlib import Path

RAIZ = Path("/sys/class/power_supply")


def ler(caminho: Path) -> str:
    try:
        return caminho.read_text().strip()
    except OSError:
        return ""


def desligar_controle(nome):
    # Roda como root: so aceita nomes do xone e so escreve em "poweroff".
    if not re.fullmatch(r"gip\d+\.\d+", nome):
        return "badName"
    try:
        # .../<adaptador USB>/gipN/gipN.M/power_supply/gipN.M
        gip = (RAIZ / nome).resolve().parents[2]
        dongle = gip.parent
        if not (dongle / "poweroff").exists():
            return "unsupported"
        slots = [int(n) for n in re.findall(r"\[(\d+)\]\*", (dongle / "active_clients").read_text())]
        gips = sorted((p for p in dongle.glob("gip*") if re.fullmatch(r"gip\d+", p.name)), key=lambda p: int(p.name[3:]))
        if gip not in gips or len(gips) != len(slots):
            return "noSlot"
        (dongle / "poweroff").write_text(str(sorted(slots)[gips.index(gip)]))
        return ""
    except OSError as e:
        return "error|" + str(e)

# --- Registrar no adaptador o controle ligado pelo cabo (como no Windows) ---
USB = Path("/sys/bus/usb/devices")
DONGLE = Path("/sys/bus/usb/drivers/xone-dongle")
DEBUG = ("/proc/dynamic_debug/control", "/sys/kernel/debug/dynamic_debug/control")
CLAIM, RELEASE, BULK = 0x8004550F, 0x80045510, 0xC0185502
MAC = r"(?:[0-9a-f]{2}:){5}[0-9a-f]{2}"


def arquivo_endereco():
    return Path(os.environ.get("DECKY_PLUGIN_SETTINGS_DIR", "/var/tmp")) / "adaptador.txt"


def ligar_log():
    for controle in DEBUG:
        try:
            Path(controle).write_text("func xone_mt76_init_address +p")
            return
        except OSError:
            pass


def endereco_no_log(log):
    achados = re.findall(r"xone_mt76_init_address: (?:fuse_address=|address=|overriding MAC address to )(" + MAC + ")", log)
    return achados[-1] if achados else ""


def endereco_do_adaptador():
    # O log mais recente vale mais que o salvo (o adaptador pode ter sido trocado).
    try:
        # O Python do Decky muda LD_LIBRARY_PATH, o que quebra programas do sistema.
        log = subprocess.run(["dmesg"], capture_output=True, text=True, timeout=10,
                             env={**os.environ, "LD_LIBRARY_PATH": ""}).stdout
    except (OSError, subprocess.SubprocessError):
        log = ""
    novo = endereco_no_log(log)
    salvo = ler(arquivo_endereco())
    endereco = novo or salvo
    if not re.fullmatch(MAC, endereco):
        return ""
    if endereco != ler(arquivo_endereco()):
        try:
            arquivo_endereco().parent.mkdir(parents=True, exist_ok=True)
            arquivo_endereco().write_text(endereco)
        except OSError:
            pass
    return endereco


def pacote(endereco):
    dados = bytes([0x06]) + bytes.fromhex(endereco.replace(":", "")) + b"US" + bytes([0, 0x0F, 0, 0, 0, 0x1F])
    return bytes([0x05, 0x20, 0x01, len(dados)]) + dados


def controles_no_cabo():
    """Controles da Microsoft ligados por USB: (interface, no usbfs, endpoint de saida)."""
    achados = []
    for i in USB.glob("*:1.0"):
        if (ler(i / "bInterfaceClass"), ler(i / "bInterfaceSubClass"), ler(i / "bInterfaceProtocol")) != ("ff", "47", "d0"):
            continue
        dev = USB / i.name.split(":")[0]
        if ler(dev / "idVendor") != "045e":
            continue
        saidas = [int(ler(e / "bEndpointAddress"), 16) for e in i.glob("ep_*")
                  if ler(e / "direction") == "out" and ler(e / "type") == "Interrupt"]
        if saidas:
            no = "/dev/bus/usb/%03d/%03d" % (int(ler(dev / "busnum")), int(ler(dev / "devnum")))
            achados.append((i.name, no, saidas[0]))
    return achados


def enviar(intf, no, saida, dados):
    # O driver precisa soltar o controle por um instante.
    link = USB / intf / "driver"
    driver = link.resolve() if link.exists() else None
    if driver:
        (driver / "unbind").write_text(intf)
    try:
        fd = os.open(no, os.O_RDWR)
        try:
            numero = struct.pack("I", 0)
            fcntl.ioctl(fd, CLAIM, numero)
            buf = ctypes.create_string_buffer(dados, len(dados))
            fcntl.ioctl(fd, BULK, struct.pack("IIIxxxxQ", saida, len(dados), 1000, ctypes.addressof(buf)))
            time.sleep(0.5)
            fcntl.ioctl(fd, RELEASE, numero)
        finally:
            os.close(fd)
    finally:
        if driver:
            (driver / "bind").write_text(intf)


class Pareador:
    def __init__(self):
        self.vistos = {}  # (interface, no) -> ciclos vistos; None = ja tratado
        self.estado = ""

    def passo(self):
        atuais = controles_no_cabo()
        chaves = {(c[0], c[1]) for c in atuais}
        self.vistos = {k: v for k, v in self.vistos.items() if k in chaves}
        if not any(DONGLE.glob("*:*")):
            return
        for intf, no, saida in atuais:
            n = self.vistos.get((intf, no), 0)
            if n is None:
                continue
            self.vistos[(intf, no)] = n + 1
            if n < 1:
                continue  # espera o driver terminar de iniciar o controle
            endereco = endereco_do_adaptador()
            if not endereco:
                self.estado = "replug"
                continue
            self.vistos[(intf, no)] = None  # uma tentativa por conexao
            try:
                enviar(intf, no, saida, pacote(endereco))
                self.estado = "paired"
            except OSError as e:
                self.estado = "pairFail|" + str(e)


class Plugin:
    async def _main(self):
        self.pareador = Pareador()
        ligar_log()
        while True:
            try:
                await asyncio.to_thread(self.pareador.passo)
            except Exception as e:
                self.pareador.estado = "pairFail|" + str(e)
            await asyncio.sleep(2)

    async def pareamento(self) -> str:
        pareador = getattr(self, "pareador", None)
        return pareador.estado if pareador else ""

    async def desligar(self, nome: str) -> str:
        return desligar_controle(nome)

    async def baterias(self) -> list:
        """Baterias de controle publicadas pelo xone (gip*)."""
        return [
            {"nome": p.name, "nivel": ler(p / "capacity_level"), "estado": ler(p / "status")}
            for p in sorted(RAIZ.glob("gip*"))
        ]
