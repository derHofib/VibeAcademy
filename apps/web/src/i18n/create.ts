/** Texte für den gemeinsamen Einstieg „Was möchtest du anlegen?“ (`/verwaltung/neu`). */
export const tcr = {
  back: 'Schulungen',
  title: 'Was möchtest du anlegen?',
  sub: 'Alle Arten führen zum gleichen Nachweis. Termine kannst du später jederzeit zu einer Schulung ergänzen.',
  choose: 'Auswählen',
  kinds: {
    online: {
      title: 'Online-Unterweisung',
      sub: 'Selbst lesen, Wissenscheck, Unterschrift',
      points: ['PDF hochladen', 'Lesenachweis je Seite', 'Einladung per persönlichem Link'],
    },
    praesenz: {
      title: 'Präsenztermin',
      sub: 'Vor Ort mit QR-Check-in',
      points: ['Datum, Raum und Dozent', 'Anwesenheit per QR oder Tablet', 'Gegenzeichnen nach dem Termin'],
    },
    online_live: {
      title: 'Live-Online',
      sub: 'Teams, Zoom oder ähnlich',
      points: ['QR-Codes für deine Folien', 'Einchecken vom geteilten Bildschirm', 'Ohne Handy per Link aus dem Chat'],
    },
    extern: {
      title: 'Externe Schulung',
      sub: 'Beim Anbieter gebucht',
      points: ['Anbieter, Termin und Kosten', 'Teilnehmende einladen', 'Zertifikat hochladen und freigeben'],
    },
  },
  liveExtern: 'Externe Live-Schulung mit QR-Check-in (Anbieter schult bei euch)?',
  liveExternLink: 'Termin vom Typ „Live extern“ anlegen',
  drafts: 'Entwürfe fortsetzen',
  draftsSub: 'Schulungen, deren aktuelle Version noch nicht veröffentlicht ist.',
  draftMeta: (status: string, date: string) => `${status} · angelegt am ${date}`,
  resume: 'Fortsetzen',
  noDrafts: 'Keine offenen Entwürfe.',
};
