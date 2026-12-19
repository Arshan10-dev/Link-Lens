// Educational simulations. All organisations, people and domains are fictional (.example is a reserved, non-routable TLD).
const T = (text, hotspot) => (hotspot ? { text, hotspot } : { text });

export const SCENARIOS = [
  {
    id: 'payroll-update', title: 'The payroll portal update', difficulty: 'Starter', channel: 'Email', org: 'Northwind Logistics (fictional)', minutes: 3,
    intro: 'You work in the Northwind Logistics finance team. This message arrives on a Monday morning. Decide whether it is phishing and mark the evidence that supports your decision.',
    fields: [
      { label: 'From', parts: [T('Northwind Payroll <', null), T('payroll@northwind-payrol1.example', 'sender'), T('>')] },
      { label: 'Subject', parts: [T('Action required: confirm your direct deposit details')] },
      { label: 'Received', parts: [T('Mon 07:02', 'time')] },
    ],
    body: [T('Dear '), T('employee', 'greeting'), T(',\n\nWe are migrating to a new payroll system. '), T('You must confirm your bank details within 24 hours or your next salary payment will be delayed.', 'urgency'), T('\n\nSign in here to verify your account: '), T('https://northwind-payrol1.example/secure/login', 'link'), T('\n\nPayroll Team\nNorthwind Logistics, 14 Harbour Road', 'signature')],
    hints: ['Look closely at the characters in the sender address.', 'Compare the link address with the company name you know.', 'Consider how the message tries to make you feel.'],
    verdict: 'phishing',
    hotspots: {
      sender: { redFlag: true, label: 'Sender address', explanation: 'The domain uses the digit "1" in place of the letter "l" (northwind-payrol1). Lookalike domains are inexpensive to register.' },
      greeting: { redFlag: true, label: 'Greeting', explanation: 'An impersonal greeting suggests a bulk message. Payroll teams normally address you by name.' },
      urgency: { redFlag: true, label: 'Deadline and penalty', explanation: 'A short deadline tied to your pay is designed to stop you from verifying the request.' },
      link: { redFlag: true, label: 'Sign-in link', explanation: 'The link leads to the same lookalike domain and asks you to sign in. Real payroll changes happen in the portal you already use.' },
      time: { redFlag: false, label: 'Time received', explanation: 'Timing alone proves nothing. Attackers and legitimate senders both send at any time.' },
      signature: { redFlag: false, label: 'Signature block', explanation: 'A convincing signature is easy to copy and is not evidence of legitimacy.' },
    },
    debrief: 'The safe path is to open the payroll portal by typing its address or using your saved bookmark, and to ask HR through a known channel if a migration is really happening.',
  },
  {
    id: 'parcel-sms', title: 'The missed parcel text', difficulty: 'Starter', channel: 'SMS', org: 'Brightline Couriers (fictional)', minutes: 2,
    intro: 'You are expecting no deliveries this week. A text arrives from an unknown number.',
    fields: [{ label: 'From', parts: [T('+44 7700 900123', 'number')] }],
    body: [T('Brightline: Your parcel could not be delivered. '), T('Pay a £1.45 redelivery fee', 'fee'), T(' to avoid it being returned: '), T('https://brtln.example/r/8JkQ2', 'link'), T('\n\nReply STOP to opt out.', 'optout')],
    hints: ['Think about whether you ordered anything.', 'What does the link tell you about who runs it?', 'Why would a small fee matter to an attacker?'],
    verdict: 'phishing',
    hotspots: {
      number: { redFlag: true, label: 'Unknown number', explanation: 'Real couriers usually text from a registered short code or a named sender, and you would normally have a tracking number from the shop.' },
      fee: { redFlag: true, label: 'Small fee request', explanation: 'The small amount lowers your guard. The real goal is to capture your card details.' },
      link: { redFlag: true, label: 'Shortened link', explanation: 'The link uses an unfamiliar short domain, so you cannot tell where it leads. Use the courier\'s official app or website with your tracking number instead.' },
      optout: { redFlag: false, label: 'Opt-out line', explanation: 'Opt-out wording appears in legitimate and fraudulent texts alike, so it does not prove anything.' },
    },
    debrief: 'Do not tap the link. If you expect a parcel, use the retailer\'s order page or the courier\'s official app. Report scam texts to your mobile provider.',
  },
  {
    id: 'credit-union-legit', title: 'The security notice that is real', difficulty: 'Intermediate', channel: 'Email', org: 'Harbor Credit Union (fictional)', minutes: 3,
    intro: 'Not every unexpected message is a scam. Harbor Credit Union is your bank. Read carefully and avoid flagging things that are not actually evidence of fraud.',
    fields: [
      { label: 'From', parts: [T('Harbor Credit Union <', null), T('notices@harborcu.example', 'sender'), T('>')] },
      { label: 'Subject', parts: [T('A new device signed in to your account')] },
    ],
    body: [T('Hello '), T('Maya', 'name'), T(',\n\nWe noticed a sign-in from a new device on '), T('14 March at 09:12', 'time'), T('. '), T('If this was you, no action is needed.', 'noaction'), T('\n\nIf you do not recognise it, open the Harbor app or type harborcu.example into your browser and go to Security, or call the number on the back of your card. '), T('We will never ask for your password, PIN or one-time code by email or phone.', 'never'), T('\n\nReference: HCU-20931', 'reference')],
    hints: ['Check whether the message asks you to click anything.', 'Does it ask for credentials or money?', 'Which details would a scammer have to fake, and which are simply normal?'],
    verdict: 'legitimate',
    hotspots: {
      sender: { redFlag: false, label: 'Sender address', explanation: 'The domain matches the one the message tells you to use, and it is spelled consistently. Matching alone is not proof, but nothing here is suspicious.' },
      name: { redFlag: false, label: 'Personalised greeting', explanation: 'A real name is a mild positive, not a guarantee.' },
      time: { redFlag: false, label: 'Specific time', explanation: 'Specific details are normal in genuine alerts.' },
      noaction: { redFlag: false, label: 'No action needed', explanation: 'The message does not create pressure and gives you a safe way to check.' },
      never: { redFlag: false, label: 'Credential warning', explanation: 'Stating that the bank will never ask for secrets is consistent with real security notices.' },
      reference: { redFlag: false, label: 'Reference number', explanation: 'Reference numbers are normal. Do not treat every number as a red flag.' },
    },
    debrief: 'This message contains no links or requests and directs you to verify through channels you control. Good investigators avoid false alarms as well as missing real threats. Unrequested alerts are still best verified in the official app.',
  },
  {
    id: 'shared-document', title: 'The shared document', difficulty: 'Intermediate', channel: 'Email', org: 'Kestrel Cloud (fictional)', minutes: 4,
    intro: 'A colleague appears to have shared a file through Kestrel Cloud, the storage service your company uses.',
    fields: [
      { label: 'From', parts: [T('"Priya (via Kestrel Cloud)" <', 'display'), T('share-notify@kestrel-docs.example-share.net', 'sender'), T('>')] },
      { label: 'Reply-To', parts: [T('priya.r.collab@mailbox.example', 'replyto')] },
      { label: 'Subject', parts: [T('Priya shared "Q3 salary review" with you')] },
    ],
    body: [T('Priya has shared a document with you.\n\n'), T('Q3 salary review.pdf', 'file'), T('\n\nTo view it you must '), T('sign in with your work email and password', 'creds'), T(':\n'), T('https://kestrel-docs.example-share.net/view?id=3f91', 'link'), T('\n\nThis link expires in 2 hours.', 'expiry')],
    hints: ['Look at the whole domain name, reading from right to left.', 'Where would a reply go?', 'Why would a file named like this be attractive to you?'],
    verdict: 'phishing',
    hotspots: {
      display: { redFlag: true, label: 'Display name', explanation: 'Display names are free text. Anyone can write "via Kestrel Cloud" while sending from an unrelated domain.' },
      sender: { redFlag: true, label: 'Sender domain', explanation: 'The real domain is example-share.net. "kestrel-docs" is just a subdomain label placed in front to look official.' },
      replyto: { redFlag: true, label: 'Reply-To address', explanation: 'Replies go to a free mailbox that has nothing to do with Kestrel Cloud.' },
      file: { redFlag: true, label: 'Tempting file name', explanation: 'Salary documents exploit curiosity. Treat unexpected sensitive-sounding files with extra care.' },
      creds: { redFlag: true, label: 'Credential request', explanation: 'A file viewer should not need your work password through an unfamiliar site. Open Kestrel Cloud directly instead.' },
      link: { redFlag: true, label: 'View link', explanation: 'The link goes to the same unrelated domain.' },
      expiry: { redFlag: false, label: 'Expiry notice', explanation: 'Expiry notices appear in genuine sharing emails too. On its own this is only mild pressure.' },
    },
    debrief: 'Open Kestrel Cloud directly and check "Shared with me". If nothing is there, ask Priya through chat or phone, and report the message to security.',
  },
  {
    id: 'ceo-invoice', title: 'The urgent invoice from the director', difficulty: 'Advanced', channel: 'Email', org: 'Atlas Freight (fictional)', minutes: 4,
    intro: 'You handle supplier payments at Atlas Freight. The managing director emails you from what looks like her usual address.',
    fields: [
      { label: 'From', parts: [T('Elena Marsh <', null), T('elena.marsh@atlasfreight.example', 'sender'), T('>')] },
      { label: 'Reply-To', parts: [T('elena.marsh.atlas@proton-mail.example', 'replyto')] },
      { label: 'Subject', parts: [T('Confidential: payment today')] },
    ],
    body: [T('Hi,\n\nI am in meetings all day and cannot take calls. '), T('Please wire 48,500 EUR to our new supplier today', 'payment'), T(' using the details below. '), T('Keep this between us until the deal is announced.', 'secrecy'), T('\n\nIBAN: DE00 0000 0000 0000 0000 00 (Danube Components GmbH)\n\n'), T('I will not be able to confirm by phone, so just reply here once done.', 'nophone'), T('\n\nElena', 'signature')],
    hints: ['Compare the From address with where a reply would go.', 'What process normally protects payments from mistakes?', 'List the ways this message prevents you from verifying it.'],
    verdict: 'phishing',
    hotspots: {
      sender: { redFlag: false, label: 'From address', explanation: 'The From address appears to match the company, but From addresses can be spoofed or the account compromised. The mismatch is revealed elsewhere.' },
      replyto: { redFlag: true, label: 'Reply-To address', explanation: 'Your reply would go to an outside mailbox, not to Elena\'s company address. This is a hallmark of business email compromise.' },
      payment: { redFlag: true, label: 'Same-day wire to a new supplier', explanation: 'Urgent payments to new payees outside normal approval are the core of invoice fraud.' },
      secrecy: { redFlag: true, label: 'Request for secrecy', explanation: 'Secrecy isolates you from colleagues who would spot the fraud.' },
      nophone: { redFlag: true, label: 'No verification possible', explanation: 'Blocking phone confirmation is deliberate. Always verify payment requests using a number you already know.' },
      signature: { redFlag: false, label: 'Short sign-off', explanation: 'A brief sign-off fits a busy executive. It is not suspicious by itself.' },
    },
    debrief: 'Follow the payment-approval process and call Elena on her known number. Never change payment details on the strength of an email alone.',
  },
];

export const publicScenario = (s) => ({
  id: s.id, title: s.title, difficulty: s.difficulty, channel: s.channel, org: s.org, minutes: s.minutes, intro: s.intro,
  fields: s.fields, body: s.body, hints: s.hints,
  hotspots: Object.entries(s.hotspots).map(([id, h]) => ({ id, label: h.label })),
  simulation: true,
});

export const listScenarios = () => SCENARIOS.map((s) => ({ id: s.id, title: s.title, difficulty: s.difficulty, channel: s.channel, org: s.org, minutes: s.minutes, redFlagCount: undefined }));

export function gradeScenario(s, { verdict, flagged }) {
  const set = new Set(flagged);
  const red = Object.entries(s.hotspots).filter(([, h]) => h.redFlag).map(([id]) => id);
  const hits = red.filter((id) => set.has(id)).length;
  const falsePos = [...set].filter((id) => s.hotspots[id] && !s.hotspots[id].redFlag).length;
  const verdictCorrect = verdict === s.verdict;
  const evidencePts = red.length ? Math.max(0, Math.min(1, (hits - 0.5 * falsePos) / red.length)) * 50 : (falsePos ? 0 : 50);
  const score = Math.round((verdictCorrect ? 50 : 0) + evidencePts);
  return {
    score, verdictCorrect, correctVerdict: s.verdict, passed: verdictCorrect && score >= 70, debrief: s.debrief,
    evidence: Object.entries(s.hotspots).map(([id, h]) => ({ id, label: h.label, redFlag: h.redFlag, flagged: set.has(id), outcome: h.redFlag ? (set.has(id) ? 'found' : 'missed') : set.has(id) ? 'false_alarm' : 'correctly_ignored', explanation: h.explanation })),
  };
}
