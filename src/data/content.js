// All page content in one place, taken from the widmer-ai site (src/components, hero/modes.ts).
// Phone and e-mail are Roger's (the boss), from the old site.

export const CONTACT = {
  company: "Widmer Dämmungen GmbH",
  person: "Roger",
  street: "Buchenweg 13",
  city: "4614 Hägendorf",
  region: "SO",
  phone: "079 330 23 08",
  tel: "tel:+41793302308",
  email: "roger@widmergmbh.ch",
  maps: "https://maps.google.com/?q=Buchenweg+13+4614+H%C3%A4gendorf",
  areas: ["Aargau", "Solothurn", "Basel-Landschaft", "Bern", "Zürich", "Luzern"],
};

// The three insulation types, as the pipe section shows them. Layers go from the inside out.
// `field` drives the isotherm background: +1 a hot pipe, −1 a cold one, 0 sound (rings instead of heat).
export const MODES = {
  warm: {
    label: "Wärme", name: "Wärmedämmung", code: "TYP-W · DIN 4140", accent: "#eb5b56", field: 1,
    claim: "Wärme bleibt drin.", mid: ["Innen 80 °C.", "Aussen 24 °C."],
    layers: {
      medium: { label: "Medium", name: "Heizwasser", value: "80 °C", desc: "Niedertemperatur-Heizungswasser im geschlossenen Verteilkreislauf nach SWKI BT102-01.", specs: [["Vorlauf / Rücklauf", "80 °C / 60 °C"], ["Betriebsdruck", "PN 6"], ["Wasserqualität", "VDI 2035, entsalzt"], ["Volumenstrom", "ca. 1,1 m³/h"]] },
      pipe: { label: "Träger", name: "Stahlrohr", value: "DN 100 · ⌀ 114,3", desc: "Nahtloses Präzisionsstahlrohr für Heizungs- und Warmwasseranwendungen mit geschweissten Verbindungen.", specs: [["Werkstoff", "S235JR · 1.0038"], ["Norm", "EN 10220 / EN 10216-2"], ["Abmessung", "⌀ 114,3 × 3,6 mm"], ["Verbindung", "WIG-Schweissmuffe"]], maker: "Mannesmann Line Pipe · Salzgitter" },
      insul: { label: "Dämmstoff", name: "Mineralwolle", value: "60 mm · λ 0.035", desc: "Mineralwolle-Rohrschale für die Wärmedämmung von Heizungs- und Warmwasserleitungen.", specs: [["Dichte", "100 kg/m³"], ["λ bei 50 °C", "0.035 W/mK"], ["Temp. max.", "640 °C"], ["Brandklasse", "A1 nach EN 13501-1"]], maker: "Rockwool ProRox PS 960" },
      mantle: { label: "Mantel", name: "Aluzink-Mantel", value: "0,8 mm", desc: "Aluzink-Blechmantel als mechanischer und feuchtigkeitsabweisender Schutz.", specs: [["Werkstoff", "Aluzink AZ185"], ["Dicke", "0,8 mm"], ["Verbindung", "Längsfalz · Spannband"], ["Korrosivität", "C3 nach EN ISO 12944"]], maker: "Wickeder Westfalenstahl · Galfan" },
    },
    perf: { label: "Leistung", name: "Verlustreduktion", value: "−68 %", specs: [["q̇ ungedämmt", "94 W/m"], ["q̇ gedämmt", "30 W/m"], ["Reduktion", "−68 %"], ["Amortisation", "≈ 2,4 Jahre"]] },
  },
  cold: {
    label: "Kälte", name: "Kältedämmung", code: "TYP-K · SIA 380/1", accent: "#3d8fdc", field: -1,
    claim: "Kälte auch.", mid: ["Innen 6 °C.", "Aussen trocken."],
    layers: {
      medium: { label: "Medium", name: "Kaltwasser", value: "6 °C", desc: "Kaltwasser für Klima- und Prozesskälteanlagen, geschlossener Kreislauf mit Frostschutz.", specs: [["Vorlauf / Rücklauf", "6 °C / 12 °C"], ["Betriebsdruck", "PN 10"], ["Frostschutz", "Glykol 25 %"], ["Volumenstrom", "ca. 0,7 m³/h"]] },
      pipe: { label: "Träger", name: "Kupferrohr", value: "⌀ 28 × 1,5", desc: "Kupferrohr für Klima- und Kältetechnik, hartgelötete Pressverbindung mit Lötfitting.", specs: [["Werkstoff", "Cu-DHP · CW024A"], ["Norm", "EN 1057"], ["Abmessung", "⌀ 28 × 1,5 mm"], ["Verbindung", "Hartgelötet · Pressfitting"]], maker: "KME Germany · WICU" },
      insul: { label: "Dämmstoff", name: "Armaflex AC", value: "32 mm · μ ≥ 10 000", desc: "Synthesekautschuk-Dämmung mit hoher Wasserdampfdiffusionsdichte zur Kondensatvermeidung.", specs: [["Werkstoff", "FEF (Elastomer)"], ["λ bei 0 °C", "0.033 W/mK"], ["μ-Wert", "≥ 10 000"], ["Brandklasse", "B/BL-s3,d0"]], maker: "Armacell · Armaflex AC" },
      mantle: { label: "Mantel", name: "Dampfsperre", value: "PVC · 0,5 mm", desc: "Selbstklebende PVC-Dampfsperre, schliesst Fugen und Stossbereiche kondensatdicht ab.", specs: [["Werkstoff", "PVC, weichmacherfrei"], ["Dicke", "0,5 mm"], ["Verbindung", "Selbstklebebahn 50 mm"], ["sd-Wert", "> 1500 m"]], maker: "Armacell · Arma-Chek Silver" },
    },
    perf: { label: "Leistung", name: "Kondensat", value: "0 g/m²·h", specs: [["Raumlufttemperatur", "26 °C"], ["Rel. Luftfeuchte", "65 %"], ["Taupunkt", "18,8 °C"], ["Oberflächentemp.", "20,4 °C"]] },
  },
  sound: {
    label: "Schall", name: "Schalldämmung", code: "TYP-S · DIN 4109", accent: "#20b4b6", field: 0,
    claim: "Lärm bleibt draussen.", mid: ["Innen 47 dB.", "Aussen 19 dB."],
    layers: {
      medium: { label: "Medium", name: "Abwasser", value: "4,5 l/s", desc: "Schmutz- und Abwasser in Fallleitungen, Geräuschanregung durch Aufprall und Strömungsturbulenz.", specs: [["Durchfluss", "Q = 4,5 l/s"], ["Füllgrad", "h/d = 0,5"], ["Strömung", "halbgefüllt"], ["Anschluss", "DN 100"]] },
      pipe: { label: "Träger", name: "Gussrohr SML", value: "DN 100 · 4,0 mm", desc: "Gussrohr im SML-System mit Rapid-Verbindern, hohe Eigenmasse dämpft Körperschall.", specs: [["Werkstoff", "Grauguss EN-GJL-150"], ["Norm", "EN 877"], ["Wandstärke", "4,0 mm"], ["Verbindung", "Rapid-Schelle 1.4301"]], maker: "Düker · SML" },
      insul: { label: "Dämmstoff", name: "Schwerfolie + MiWo", value: "25 mm · 7 kg/m²", desc: "Schwerfolie auf Mineralwolle-Trägermatte: ein Masse-Feder-System für Luft- und Körperschall.", specs: [["Flächenmasse m″", "7 kg/m²"], ["Dicke (gesamt)", "25 mm"], ["Werkstoff", "PE-Schwerfolie + MiWo"], ["Rw (Konstruktion)", "≥ 28 dB"]], maker: "Isover · Akusto Wave 50" },
      mantle: { label: "Mantel", name: "MiWo-Bandage", value: "50 mm", desc: "Mineralwolle-Bandage als entkoppelnde äussere Lage zur Reduktion der Abstrahlung.", specs: [["Werkstoff", "Steinwolle"], ["Dicke", "50 mm"], ["Dichte", "40 kg/m³"], ["Fixierung", "Bindedraht · Klebeband"]], maker: "Rockwool · Klimarock" },
    },
    perf: { label: "Leistung", name: "Schallreduktion", value: "−28 dB(A)", specs: [["Lp ungedämmt", "47 dB(A)"], ["Lp gedämmt", "19 dB(A)"], ["Reduktion ΔL", "−28 dB(A)"], ["Prüfnorm", "EN 14366"]] },
  },
};

export const SERVICES = [
  { id: "waerme", name: "Wärme", tag: "Heizung & Sanitär", img: "waerme", tone: "#eb5b56",
    lead: "Vorlauf, Rücklauf, Warmwasser, Speicher und Verteiler. Wir montieren Mineralwolle-Schalen mit Aluzink-Mantel und setzen sie sauber an Schellen, Bögen und Armaturen ab.",
    items: ["Vorlauf / Rücklauf", "Warmwasser / Zirkulation", "Speicher & Boiler", "Verteiler & Armaturen", "Fernwärme-Hausanschluss", "Demontage & Nachisolation"], norms: ["SWKI BT102-01", "EN ISO 12241", "DIN 4140"] },
  { id: "kaelte", name: "Kälte", tag: "Kälte & Klima", img: "real-steig", tone: "#3d8fdc",
    lead: "Kaltwasser, Kältemittel und Tiefkühl. Synthesekautschuk mit lückenlos verklebter Dampfsperre. Keine Tropfen am Mantel, keine Eisringe an der Aufhängung.",
    items: ["Klima- & Kaltwasser", "Kältemittelleitungen", "Tiefkühl bis −40 °C", "Serverraum-Hydraulik", "Dampfsperre μ ≥ 10 000", "Tauwasser-Berechnung"], norms: ["SIA 380/1", "EN 14304", "VDI 2055"] },
  { id: "schall", name: "Schall", tag: "Schall & Akustik", img: "schall", tone: "#20b4b6",
    lead: "Abwasserfallleitungen, Pumpenräume, Druckhalter und RLT-Aggregate. Masse-Feder-Systeme mit Schwerfolie und Bandage. Wir messen die Werte, statt sie zu schätzen.",
    items: ["Abwasserfallleitungen", "Lüftungs-Aggregate", "Druckhalter / Pumpen", "Maschinen-Einhausung", "Schwerfolien-Aufbau", "Messprotokoll EN 14366"], norms: ["DIN 4109", "SIA 181", "EN 14366"] },
  { id: "lueftung", name: "Lüftung", tag: "Lüftung & RLT", img: "lueftung", tone: "#8fb4c9",
    lead: "Rechteckkanäle, Wickelfalzrohre, Aggregat-Aussenisolation und Energierückgewinnung. Wir dämmen die gesamte Luftverteilung: glatte Mäntel, dichte Stösse.",
    items: ["Rechteckkanäle", "Wickelfalz-Rohre", "RLT-Aggregat aussen", "WRG / Plattenwärmetauscher", "Aluzink-Mantel", "Kondensatschutz Klima"], norms: ["SWKI VA101-01", "SIA 382/1"] },
  { id: "wartung", name: "Wartung", tag: "Service & Bestand", img: "real-pumpe", tone: "#c9b38f",
    lead: "Periodische Inspektion bestehender Anlagen. Wir reparieren defekte Mäntel, führen Energieaudits durch und isolieren kalte Brücken nach. Klein anfangen, gross sparen.",
    items: ["Inspektion & Energieaudit", "Reparatur & Flickwerk", "Nachisolation kalter Brücken", "Bauteilaustausch im Bestand", "Fotoprotokoll", "Notfall innert 24 h"], norms: ["SIA 380/1", "GEAK"] },
];

export const STEPS = [
  { name: "Besichtigung", text: "Wir kommen mit Massband und Rechenstift vorbei.", from: 0, to: 14 },
  { name: "Berechnung", text: "Dämmdicken nach EN ISO 12241, Tauwasser, Schall.", from: 10, to: 34 },
  { name: "Offerte", text: "Sauber und verbindlich, innert zehn Arbeitstagen.", from: 30, to: 46 },
  { name: "Montage", text: "Im Bauprogramm, im laufenden Betrieb, termintreu.", from: 44, to: 88 },
  { name: "Abnahme", text: "Fotoprotokoll, Messwerte, Dokumentation.", from: 84, to: 100 },
];

// The team. Portraits from the studio shoot, cut out (scripts/cutout.swift). First names only, as Roger wants it.
export const TEAM = [
  { id: "roger", name: "Roger" },
  { id: "denis", name: "Denis" },
  { id: "marc", name: "Marc" },
];

// Real site photos (photos/, spring 2026). Captions describe what is visible; refine them with Roger.
export const JOURNAL = [
  { img: "real-zentrale", date: "21.05.2026", name: "Kälteverteilung Technikzentrale", what: "Elastomer · Kälte" },
  { img: "real-bogen", date: "06.05.2026", name: "Bogen und Abgang, sauber gestossen", what: "Formteile · Kälte" },
  { img: "real-steig", date: "29.04.2026", name: "Steigzone mit Armaturen", what: "Ventilkappen · Kälte" },
  { img: "real-pumpe", date: "13.05.2026", name: "Pumpengruppe bis an den Motor", what: "Pumpe · Kondensatschutz" },
  { img: "real-tauscher", date: "04.06.2026", name: "Plattentauscher mit Haube", what: "Haube · Anschlüsse" },
  { img: "real-decke", date: "29.04.2026", name: "Deckenverteilung", what: "Elastomer · Absperrungen" },
];
