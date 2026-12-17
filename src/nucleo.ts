// Parte sem React: libera o icone nativo e escreve a bateria nos dados da Steam.
export type Bateria = { nome: string; nivel: string; estado: string };

// O xone so informa faixas; a porcentagem abaixo e uma aproximacao.
export const NIVEIS: Record<string, number> = { Full: 100, High: 70, Normal: 45, Low: 15, Critical: 5 };
const XBOX = [31, 32, 46];
const FALSO = 1000;

// No cabo o controle nao informa o nivel: o xone publica "Unknown" + "Not charging".
export const noCabo = (b: Bateria) => b.nivel === "Unknown" && b.estado === "Not charging";

// The header's controller icon: old builds name its CSS class, new ones are recognized by the fields it reads.
const ehIcone = (src: string) =>
  src.includes("ControllerBatteryImgContainer") ||
  (src.includes("ucBatteryLevel") && src.includes("eControllerType") && src.includes("bWireless") && src.includes("bBluetooth"));

export function instalarIcone(w: any) {
  // Steam now loads its UI as ES modules and Decky exposes the JSX runtime as SP_JSX.
  // The old webpack lookup is kept as a fallback for older Steam clients.
  let rt: any = typeof w.SP_JSX?.jsx === "function" ? w.SP_JSX : undefined;
  if (!rt && typeof w.webpackChunksteamui?.push === "function") {
    let req: any;
    w.webpackChunksteamui.push([[Symbol("xbox-battery")], {}, (r: any) => { req = r; }]);
    for (const id of Object.keys(req?.m ?? {})) {
      const src = String(req.m[id]);
      if (!src.includes("DesktopBatteryRow") || !src.includes("ucBatteryLevel")) continue;
      const alias = src.match(/\(0,([\w$]+)\.jsx\)\([\w$]+,\{details:/)?.[1];
      if (!alias) continue;
      const dep = src.match(new RegExp("[^\\w$.]" + alias.replace("$", "\\$") + "=[\\w$]+\\((\\d+)\\)"))?.[1];
      if (dep) { rt = req(dep); break; }
    }
  }
  if (!rt?.jsx) throw new Error("steamChanged");

  let ativo = true;
  let meu: any;
  let base: any;
  const envoltos = new Map<any, any>();
  const eIcone = new WeakMap<any, boolean>();
  const restaura = (el: any, tipo: number): any => {
    if (Array.isArray(el)) return el.map((x) => restaura(x, tipo));
    if (!el || typeof el !== "object" || !el.props) return el;
    const props = { ...el.props };
    if (props.controllerType === FALSO) props.controllerType = tipo;
    if (props.children !== undefined) props.children = restaura(props.children, tipo);
    return { ...el, props };
  };
  const envolve = (Orig: any) => {
    if (!envoltos.has(Orig)) envoltos.set(Orig, function BateriaXbox(p: any) {
      const d = p.details, tipo = d.eControllerType;
      if (!XBOX.includes(tipo)) return Orig(p);
      const falso = new Proxy(d, { get: (o: any, k) => (k === "eControllerType" ? FALSO : o[k]) });
      return restaura(Orig({ ...p, details: falso }), tipo);
    });
    return envoltos.get(Orig);
  };
  const cria = (anterior: any) => function (this: any, type: any, props: any, key: any) {
    if (ativo && typeof type === "function" && props?.details) {
      if (!eIcone.has(type)) eIcone.set(type, ehIcone(String(type)));
      if (eIcone.get(type)) return anterior.call(this, envolve(type), props, key);
    }
    return anterior.apply(this, arguments as any);
  };
  // Outro codigo pode trocar rt.jsx depois de nos; garantir() reativa o desvio.
  const garantir = (): boolean => {
    if (!ativo || (meu && rt.jsx === meu)) return false;
    base = rt.jsx;
    meu = cria(base);
    rt.jsx = meu;
    return true;
  };
  garantir();
  const remover = () => {
    ativo = false;
    if (rt.jsx === meu) rt.jsx = base;
  };
  return { garantir, remover };
}

export function criarSincronizador(w: any) {
  const originais = new Map<string, any>();
  const nomes = new Map<number, string>(); // indice na Steam -> bateria do xone
  const chave = (c: any) => c.strSerialNumber || String(c.nControllerIndex);
  const guardado = (id: string): number | undefined => {
    try { return Number(w.localStorage.getItem("bateria-xbox:" + id)) || undefined; } catch { return undefined; }
  };
  const guardar = (id: string, v: number) => {
    try { w.localStorage.setItem("bateria-xbox:" + id, String(v)); } catch {}
  };

  function aplicar(baterias: Bateria[], redesenhar = false) {
    const store = w.ControllerStore;
    const lista: any[] = Array.from(store?.m_controllerList ?? []);
    const uteis = baterias.filter((b) => b.nivel in NIVEIS || noCabo(b));
    let i = 0, mudou = false;
    const escreve = (c: any, v: any) => {
      for (const k of Object.keys(v)) if (c[k] !== v[k]) { c[k] = v[k]; mudou = true; }
    };
    const aplicados: number[] = [];
    nomes.clear();
    for (const c of lista) {
      if (!XBOX.includes(c.eControllerType) || c.bBluetooth) continue;
      const b = uteis[i++];
      const id = chave(c);
      if (!b) {
        const o = originais.get(id);
        if (o) { escreve(c, o); originais.delete(id); }
        continue;
      }
      if (!originais.has(id)) originais.set(id, { bWireless: c.bWireless, ucBatteryLevel: c.ucBatteryLevel, bCharging: c.bCharging });
      nomes.set(c.nControllerIndex, b.nome);
      const carregando = noCabo(b);
      // no cabo: repete o ultimo nivel lido (50 se nunca houve leitura)
      const nivel = carregando ? guardado(id) ?? 50 : NIVEIS[b.nivel];
      if (!carregando) guardar(id, nivel);
      escreve(c, { bWireless: true, ucBatteryLevel: nivel, bCharging: carregando });
      if (!carregando) aplicados.push(c.nControllerIndex);
    }
    if ((mudou || redesenhar) && store?.m_controllerList) store.m_controllerList = Array.from(store.m_controllerList, (c: any) => ({ ...c }));
    // aviso nativo de bateria fraca (a propria Steam evita repetir)
    for (const n of aplicados) store.OnControllerBatteryStateInternal?.(n);
  }

  return { aplicar, desfazer: () => aplicar([]), nomeDe: (indice: number) => nomes.get(indice) };
}

// Faz o "Desligar controle" da Steam usar o adaptador nos controles do xone.
export function instalarDesligar(w: any, nomeDe: (i: number) => string | undefined, desligar: (nome: string) => void) {
  let ativo = true;
  let meu: any;
  let base: any;
  const garantir = () => {
    const input = w.SteamClient?.Input;
    if (!ativo || !input?.TurnOffController || (meu && input.TurnOffController === meu)) return;
    const anterior = input.TurnOffController;
    base = anterior;
    meu = function (this: any, indice: number, ...resto: any[]) {
      const nome = ativo ? nomeDe(indice) : undefined;
      if (nome) return desligar(nome);
      return anterior.call(this, indice, ...resto);
    };
    input.TurnOffController = meu;
  };
  garantir();
  const remover = () => {
    ativo = false;
    const input = w.SteamClient?.Input;
    if (input && input.TurnOffController === meu) input.TurnOffController = base;
  };
  return { garantir, remover };
}
