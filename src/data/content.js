// All page content in one place. Phone and e-mail are Roger's (the boss).
// No exact figures on purpose (Adrian, 2026-12-21): the benefit is an outcome in words, callouts are names and a short word.
// Materials follow the ISOLSUISSE Ausführungsnummern-Index 2023; the 3D proportions follow the suissetec Merkblatt (Sept. 2023), Tab. 6.

export const CONTACT = {
  company: "Widmer Dämmungen GmbH",
  person: "Roger",
  street: "Buchenweg 13",
  zip: "4614",
  town: "Hägendorf",
  region: "SO",
  phone: "079 330 23 08",
  tel: "tel:+41793302308",
  email: "roger@widmergmbh.ch",
  maps: "https://maps.google.com/?q=Buchenweg+13+4614+H%C3%A4gendorf",
  areas: ["Aargau", "Solothurn", "Basel-Landschaft", "Bern", "Zürich", "Luzern"],
};

// One page per sector. Layers go from the inside out and match the 3D scene (src/scripts/scene.js).
// `scene` drives the before/after illustration: what leaks without insulation, and the number that shows it.
export const SECTORS = [
  {
    slug: "waerme", label: "Wärme", accent: "#eb5b56",
    claim: "Wärme bleibt drin.",
    lead: "Wärmedämmung für Heizung und Warmwasser. Lohnt sich bei Neubau, Heizungsersatz und überall, wo der Keller warm ist.",
    benefit: "Weniger Verlust", reason: "Im kalten Keller schreibt das Energiegesetz sie vor.",
    title: "Wärmedämmung für Heizung und Warmwasser in Hägendorf SO",
    description: "Wärmedämmung von Heizungs- und Warmwasserleitungen, Speichern und Verteilern. Steinwollschalen mit Aluman-Mantel, berechnet und montiert von Widmer Dämmungen.",
    service: "Wärmedämmung",
    photo: { file: "pexels-waerme", credit: "Mariia Stepanova", url: "https://www.pexels.com/photo/36983669/", alt: "Gedämmte Rohre mit Blechmantel an einer Fassade",
      line: "Gedämmt bleibt die Wärme in der Leitung. Und kommt in der Wohnung an." },
    scene: { kind: "heat",
      without: "Ohne Dämmung strahlt die Leitung Tag und Nacht Wärme ab.", with: "Mit Dämmung kommt sie dort an, wo sie hin soll." },
    layers: [
      ["medium", "Heizwasser", "Vorlauf und Rücklauf"],
      ["pipe", "Stahlrohr", "mit Korrosionsschutz"],
      ["insul", "Steinwoll\u00adschale", "nicht brennbar"],
      ["mantle", "Aluman", "glatt"],
    ],
  },
  {
    slug: "kaelte", label: "Kälte", accent: "#3d8fdc",
    claim: "Kälte bleibt trocken.",
    lead: "Kältedämmung für Klima, Kaltwasser und Kältemittel. Nötig bei jeder neuen Kälteanlage und sofort, wenn Leitungen tropfen.",
    benefit: "Kein Tropfen", reason: "Keine nassen Decken, kein Rost an der Leitung.",
    title: "Kältedämmung für Klima und Kaltwasser in Hägendorf SO",
    description: "Kältedämmung von Kaltwasser-, Klima- und Kältemittelleitungen. Synthesekautschuk, dampfdicht verklebt, ohne Tauwasser. Widmer Dämmungen, Hägendorf SO.",
    service: "Kältedämmung",
    photo: { file: "pexels-kaelte", credit: "Arshan Ali", url: "https://www.pexels.com/photo/5711732/", alt: "Kalte Rohre mit Raureif und roten Ventilen",
      line: "Wo Kälte auf warme Luft trifft, tropft es. Ausser die Dämmung ist dicht." },
    scene: { kind: "drops",
      without: "Ohne Dämmung ist die Oberfläche kälter als der Taupunkt. Es tropft.", with: "Mit Dämmung bleibt sie darüber und trocken." },
    layers: [
      ["medium", "Kaltwasser", "Klima und Kälte"],
      ["pipe", "Kupferrohr", "mit Korrosionsschutz"],
      ["insul", "Kautschuk", "lückenlos verklebt"],
      ["mantle", "PVC-Hart\u00adfolie", "stossfest"],
    ],
  },
  {
    slug: "schall", label: "Schall", accent: "#20b4b6",
    claim: "Lärm bleibt im Rohr.",
    lead: "Schalldämmung für Abwasser, Pumpen und Aggregate. Sinnvoll bei Neubau, Umbau und überall, wo man die Leitung nachts hört.",
    benefit: "Deutlich leiser", reason: "Die Fallleitung hört man kaum noch.",
    title: "Schalldämmung für Abwasser und Haustechnik in Hägendorf SO",
    description: "Schalldämmung von Abwasserfallleitungen, Pumpen und Lüftungsaggregaten mit Synthesekautschuk und Schwerfolie ohne Blei. Widmer Dämmungen, Hägendorf SO.",
    service: "Schalldämmung",
    photo: { file: "pexels-schall", credit: "SHVETS production", url: "https://www.pexels.com/photo/8037024/", alt: "Schlafender Mensch mit Schlafmaske im blauen Nachtlicht",
      line: "Drei Uhr nachts, oben wird geduscht. Unten schläft man weiter." },
    scene: { kind: "sound",
      without: "Ohne Dämmung trägt das Rohr jedes Geräusch ins Haus.", with: "Mit Dämmung bleibt es dort, wo es entsteht." },
    layers: [
      ["medium", "Abwasser", "Fallleitung"],
      ["pipe", "Abwasserrohr", "aus Kunststoff"],
      ["insul", "Kautschuk", "federt"],
      ["mantle", "Schwerfolie", "ohne Blei"],
    ],
  },
  {
    slug: "lueftung", label: "Lüftung", accent: "#8f86e8",
    claim: "Luft bleibt auf Temperatur.",
    lead: "Dämmung für Lüftungskanäle und Aggregate. Gehört zu jeder neuen Lüftung und hilft, wo sich am Kanal Wasser bildet.",
    benefit: "Kein Kondensat", reason: "Die Luft kommt an, wie sie losgeschickt wurde.",
    title: "Dämmung für Lüftungskanäle und Aggregate in Hägendorf SO",
    description: "Dämmung von Rechteckkanälen, Wickelfalzrohren und Lüftungsaggregaten mit Mineralwoll-Platten und Aluman-Mantel. Widmer Dämmungen, Hägendorf SO.",
    service: "Lüftungsdämmung",
    photo: { file: "pexels-lueftung", credit: "Bingqian Li", url: "https://www.pexels.com/photo/32032996/", alt: "Blaue Wickelfalzrohre einer Lüftungsanlage",
      line: "Frische Luft soll im Raum ankommen. Nicht unterwegs warm oder kalt werden." },
    scene: { kind: "air",
      without: "Ohne Dämmung gibt der Kanal unterwegs Temperatur ab.", with: "Mit Dämmung bleibt die Luft, wie sie ist." },
    layers: [
      ["medium", "Zuluft", ""],
      ["pipe", "Stahlblech\u00adkanal", "verzinkt"],
      ["insul", "Mineralwoll-Platten", ""],
      ["mantle", "Aluman", "glatt"],
    ],
  },
];

// Why Widmer, in three short lines. Shown with the contact on every page.
export const WHY = ["Berechnet, nicht geschätzt.", "Selbst montiert und sauber übergeben.", "Offerte innert zehn Arbeitstagen."];

// The team. Portraits from the studio shoot, cut out (scripts/cutout.swift). First names only, as Roger wants it.
// The layout takes any number: add the next two here with a cut-out portrait in public/assets/img/team-<id>.webp.
export const TEAM = [
  { id: "roger", name: "Roger" },
  { id: "denis", name: "Denis" },
  { id: "marc", name: "Marc" },
];

// Real site photos (photos/, spring 2026).
export const JOURNAL = [
  { img: "real-zentrale", alt: "Gedämmte Kälteverteilung in einer Technikzentrale" },
  { img: "real-bogen", alt: "Gedämmter Bogen mit sauber gestossenem Abgang" },
  { img: "real-pumpe", alt: "Pumpengruppe, gedämmt bis an den Motor" },
  { img: "real-tauscher", alt: "Plattentauscher mit gedämmter Haube" },
  { img: "real-steig", alt: "Steigzone mit gedämmten Armaturen" },
  { img: "real-decke", alt: "Gedämmte Deckenverteilung mit Absperrungen" },
];
