const KEYS = ["title", "error", "none", "controller", "cable", "Full", "High", "Normal", "Low", "Critical", "unknown",
  "lastOff", "usb", "sent", "badName", "unsupported", "noSlot", "replug", "paired", "pairFail", "steamChanged"] as const;
export type Key = (typeof KEYS)[number];

// One list per language, in the same order as KEYS.
export const LANGS: Record<string, string[]> = {
  en: ["Controller", "Error", "No xone battery found", "Controller", "On cable (charging)", "Full", "High", "Medium", "Low", "Critical", "Unknown",
    "Last power off", "USB cable", "Command sent", "Invalid controller name", "This controller is not on an adapter that can power it off", "Could not find the controller's number on the adapter",
    "Unplug and replug the adapter once so its address can be read", "Cabled controller registered to the adapter", "Pairing failed", "Steam's header was not recognized (Steam may have changed)"],
  pt: ["Controle", "Erro", "Nenhuma bateria do xone encontrada", "Controle", "No cabo (carregando)", "Cheia", "Alta", "Média", "Baixa", "Crítica", "Desconhecida",
    "Último desligamento", "Cabo USB", "Comando enviado", "Nome de controle inválido", "Este controle não está num adaptador que permite desligar", "Não deu para saber o número do controle no adaptador",
    "Tire e recoloque o adaptador uma vez para ler o endereço dele", "Controle do cabo registrado no adaptador", "Falha ao parear", "O topo da Steam não foi reconhecido (a Steam pode ter mudado)"],
  es: ["Mando", "Error", "No se encontró ninguna batería de xone", "Mando", "Con cable (cargando)", "Llena", "Alta", "Media", "Baja", "Crítica", "Desconocida",
    "Último apagado", "Cable USB", "Orden enviada", "Nombre de mando no válido", "Este mando no está en un adaptador que permita apagarlo", "No se pudo saber el número del mando en el adaptador",
    "Desconecta y vuelve a conectar el adaptador una vez para leer su dirección", "Mando con cable registrado en el adaptador", "Error al emparejar", "No se reconoció la barra superior de Steam (puede que Steam haya cambiado)"],
  fr: ["Manette", "Erreur", "Aucune batterie xone trouvée", "Manette", "Branchée (en charge)", "Pleine", "Élevée", "Moyenne", "Faible", "Critique", "Inconnue",
    "Dernière extinction", "Câble USB", "Commande envoyée", "Nom de manette invalide", "Cette manette n'est pas sur un adaptateur permettant de l'éteindre", "Impossible de trouver le numéro de la manette sur l'adaptateur",
    "Débranchez puis rebranchez l'adaptateur une fois pour lire son adresse", "Manette branchée enregistrée sur l'adaptateur", "Échec de l'appairage", "L'en-tête de Steam n'a pas été reconnu (Steam a peut-être changé)"],
  de: ["Controller", "Fehler", "Kein xone-Akku gefunden", "Controller", "Am Kabel (lädt)", "Voll", "Hoch", "Mittel", "Niedrig", "Kritisch", "Unbekannt",
    "Letztes Ausschalten", "USB-Kabel", "Befehl gesendet", "Ungültiger Controllername", "Dieser Controller hängt an keinem Adapter, der ihn ausschalten kann", "Nummer des Controllers am Adapter nicht ermittelbar",
    "Adapter einmal ab- und wieder anstecken, damit seine Adresse gelesen wird", "Controller am Kabel beim Adapter registriert", "Koppeln fehlgeschlagen", "Steam-Kopfzeile nicht erkannt (Steam hat sich vielleicht geändert)"],
  it: ["Controller", "Errore", "Nessuna batteria xone trovata", "Controller", "Con cavo (in carica)", "Piena", "Alta", "Media", "Bassa", "Critica", "Sconosciuta",
    "Ultimo spegnimento", "Cavo USB", "Comando inviato", "Nome del controller non valido", "Questo controller non è su un adattatore che permette di spegnerlo", "Impossibile trovare il numero del controller sull'adattatore",
    "Scollega e ricollega l'adattatore una volta per leggerne l'indirizzo", "Controller via cavo registrato sull'adattatore", "Associazione non riuscita", "Intestazione di Steam non riconosciuta (Steam potrebbe essere cambiato)"],
  ja: ["コントローラー", "エラー", "xoneのバッテリーが見つかりません", "コントローラー", "ケーブル接続中（充電中）", "満充電", "高", "中", "低", "残りわずか", "不明",
    "前回の電源オフ", "USBケーブル", "コマンドを送信しました", "コントローラー名が無効です", "このコントローラーは電源オフに対応したアダプターに接続されていません", "アダプター上のコントローラー番号を特定できませんでした",
    "アドレスを読み取るため、アダプターを一度抜き差ししてください", "ケーブル接続のコントローラーをアダプターに登録しました", "ペアリングに失敗しました", "Steamのヘッダーを認識できません（Steamが変更された可能性があります）"],
  zh: ["手柄", "错误", "未找到 xone 电池", "手柄", "有线连接（充电中）", "充满", "高", "中", "低", "严重不足", "未知",
    "上次关机", "USB 数据线", "指令已发送", "手柄名称无效", "此手柄所在的适配器不支持关机", "无法确定手柄在适配器上的编号",
    "请将适配器拔下再插上一次，以读取其地址", "有线手柄已注册到适配器", "配对失败", "无法识别 Steam 顶栏（Steam 可能已更新）"],
};

export function language(w: any): string {
  const locale = String(w.LocalizationManager?.m_rgLocalesToUse?.[0] ?? w.navigator?.language ?? "en").toLowerCase();
  if (/^zh[-_](tw|hk|hant)/.test(locale)) return "en"; // only Simplified Chinese is translated
  const short = locale.split(/[-_]/)[0];
  return short in LANGS ? short : "en";
}

export function translator(w: any) {
  const table = LANGS[language(w)];
  // Messages may arrive as "code|detail"; anything that is not a known code is shown as is.
  return (message: string): string => {
    const [code, ...detail] = message.split("|");
    const i = KEYS.indexOf(code as Key);
    if (i < 0) return message;
    return detail.length ? `${table[i]}: ${detail.join("|")}` : table[i];
  };
}
