import { callable, definePlugin } from "@decky/api";
import { Field, PanelSection, PanelSectionRow, staticClasses } from "@decky/ui";
import { useEffect, useState } from "react";
import { translator } from "./i18n";
import { Bateria, criarSincronizador, instalarDesligar, instalarIcone, noCabo } from "./nucleo";

const lerBaterias = callable<[], Bateria[]>("baterias");
const desligarControle = callable<[nome: string], string>("desligar");
const lerPareamento = callable<[], string>("pareamento");

let ultimo: Bateria[] = [];
let erro = "";
let desligamento = "";
let pareamento = "";

function Painel() {
  const t = translator(window);
  const [, atualizar] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => atualizar((n) => n + 1), 2000);
    return () => clearInterval(timer);
  }, []);
  return (
    <PanelSection title={t("title")}>
      {erro && <PanelSectionRow><Field label={t("error")} description={t(erro)} /></PanelSectionRow>}
      {desligamento && <PanelSectionRow><Field label={t("lastOff")} description={t(desligamento)} /></PanelSectionRow>}
      {pareamento && <PanelSectionRow><Field label={t("usb")} description={t(pareamento)} /></PanelSectionRow>}
      {!ultimo.length && <PanelSectionRow><Field label={t("none")} /></PanelSectionRow>}
      {ultimo.map((b, i) => (
        <PanelSectionRow key={b.nome}>
          <Field label={`${t("controller")} ${i + 1}`} focusable
            description={t(noCabo(b) ? "cable" : b.nivel === "Unknown" ? "unknown" : b.nivel)} />
        </PanelSectionRow>
      ))}
    </PanelSection>
  );
}

export default definePlugin(() => {
  let icone: ReturnType<typeof instalarIcone> | undefined;
  // Se a interface ainda nao carregou, tenta de novo no proximo ciclo.
  const garantirIcone = (): boolean => {
    try {
      const novo = icone ? icone.garantir() : !!(icone = instalarIcone(window));
      erro = "";
      return novo;
    } catch (e: any) { erro = String(e?.message ?? e); return false; }
  };
  garantirIcone();
  const sinc = criarSincronizador(window);
  const desligar = instalarDesligar(window, sinc.nomeDe, async (nome) => {
    try { desligamento = (await desligarControle(nome)) || "sent"; }
    catch (e: any) { desligamento = String(e?.message ?? e); }
  });
  let ativo = true;
  const passo = async () => {
    try {
      const b = await lerBaterias();
      pareamento = await lerPareamento();
      if (!ativo) return;
      ultimo = b;
      sinc.aplicar(b, garantirIcone());
      desligar.garantir();
    } catch (e: any) { erro = String(e?.message ?? e); }
  };
  passo();
  const timer = setInterval(passo, 3000);

  return {
    name: "Xbox Battery",
    titleView: <div className={staticClasses.Title}>Xbox Battery</div>,
    content: <Painel />,
    icon: (
      <svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor">
        <path d="M3 7h15a1 1 0 011 1v2h2v4h-2v2a1 1 0 01-1 1H3a1 1 0 01-1-1V8a1 1 0 011-1zm1 2v6h8V9H4z" />
      </svg>
    ),
    onDismount() {
      ativo = false;
      clearInterval(timer);
      desligar.remover();
      sinc.desfazer();
      icone?.remover();
    },
  };
});
