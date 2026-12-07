import { applyTrainingDefaults, buildTerminPayload, defaultTerminValues, type TerminFormValues } from '../terminForm';

const base = (): TerminFormValues => ({ ...defaultTerminValues(new Date(2026, 11, 4)), titel: 'Erste-Hilfe-Fortbildung', provider: 'Erste-Hilfe-Ausbildung Muster e. V.' });

describe('Termin anlegen – Anfrage', () => {
  it('externe Live-Schulung mit freiem Titel und Anbieter', () => {
    const r = buildTerminPayload({ ...base(), ort: ' Schulungsraum Lager ', personIds: ['p1'] });
    expect('payload' in r).toBe(true);
    if (!('payload' in r)) return;
    expect(r.payload).toMatchObject({
      typ: 'live_extern',
      titel: 'Erste-Hilfe-Fortbildung',
      provider: 'Erste-Hilfe-Ausbildung Muster e. V.',
      ort: 'Schulungsraum Lager',
      completenessPct: 90,
      allowWalkIn: true,
      sendMail: true,
      personIds: ['p1'],
    });
    expect(new Date(r.payload.startAt).getHours()).toBe(8);
    expect(Date.parse(r.payload.endAt) - Date.parse(r.payload.startAt)).toBe(7.5 * 3600_000);
    expect(r.payload).not.toHaveProperty('trainingId');
  });

  it('Pflichtregeln: Ende nach Beginn, Titel bzw. Schulung', () => {
    expect(buildTerminPayload({ ...base(), end: '07:00' })).toEqual({ errors: { end: 'Das Ende muss nach dem Beginn liegen' } });
    expect(buildTerminPayload({ ...base(), titel: '' })).toMatchObject({ errors: { titel: expect.any(String) } });
    expect(buildTerminPayload({ ...base(), typ: 'termin' })).toMatchObject({ errors: { trainingId: expect.any(String) } });
    expect(buildTerminPayload({ ...base(), date: '' })).toMatchObject({ errors: { date: expect.any(String) } });
    expect(buildTerminPayload({ ...base(), completenessPct: '120' })).toMatchObject({ errors: { completenessPct: '1–100' } });
  });

  it('Präsenztermin mit Schulung: kein Anbieter, Trainer übernommen', () => {
    const r = buildTerminPayload({ ...base(), typ: 'termin', trainingId: 't1', titel: '', trainerPersonId: 'p9' });
    expect(r).toMatchObject({ payload: { typ: 'termin', trainingId: 't1', trainerPersonId: 'p9' } });
    if ('payload' in r) expect(r.payload).not.toHaveProperty('provider');
  });
});

describe('Termin anlegen – Live-Online (E-57)', () => {
  const termin = (): TerminFormValues => ({ ...base(), typ: 'termin', trainingId: 't1', titel: '', ort: 'Raum 1' });

  it('übernimmt Durchführung, Plattform und Link aus der Schulung', () => {
    const v = applyTrainingDefaults(termin(), { default_delivery: 'live_online', default_platform: null, default_meeting_url: 'https://teams.microsoft.com/l/x' });
    expect(v).toMatchObject({ delivery: 'live_online', platform: 'teams', meetingUrl: 'https://teams.microsoft.com/l/x' });
    expect(applyTrainingDefaults(v, { default_delivery: 'praesenz' })).toMatchObject({ delivery: 'praesenz' });
    // externe Live-Schulungen bleiben unberührt
    expect(applyTrainingDefaults({ ...termin(), typ: 'live_extern' }, { default_delivery: 'live_online' }).delivery).toBe('praesenz');
  });

  it('Anfrage: Plattform und Link statt Ort; Link nur mit https', () => {
    const r = buildTerminPayload({ ...termin(), delivery: 'live_online', platform: 'teams', meetingUrl: ' https://teams.microsoft.com/l/x ' });
    expect(r).toMatchObject({ payload: { typ: 'termin', delivery: 'live_online', platform: 'teams', meetingUrl: 'https://teams.microsoft.com/l/x' } });
    if ('payload' in r) expect(r.payload).not.toHaveProperty('ort');
    expect(buildTerminPayload({ ...termin(), delivery: 'live_online', meetingUrl: 'http://x' })).toEqual({ errors: { meetingUrl: 'Bitte einen Link mit https:// angeben' } });
    expect(buildTerminPayload(termin())).toMatchObject({ payload: { delivery: 'praesenz', ort: 'Raum 1' } });
    const ext = buildTerminPayload(base());
    if ('payload' in ext) expect(ext.payload).not.toHaveProperty('delivery');
  });
});

describe('Trainer vorbelegen', () => {
  const persons = [
    { id: 'p1', email: 'anna@example.org' },
    { id: 'p2', email: 'Dennis@Example.org' },
  ];
  it('zuletzt gewählter Trainer vor eigener Person, sonst leer', async () => {
    const { defaultTrainer } = await import('../TerminCreateSheet');
    expect(defaultTrainer(persons, 'dennis@example.org', 'p1')).toBe('p1');
    expect(defaultTrainer(persons, 'dennis@example.org', 'weg')).toBe('p2');
    expect(defaultTrainer(persons, 'niemand@example.org', null)).toBe('');
    expect(defaultTrainer(persons, undefined, null)).toBe('');
  });
});
