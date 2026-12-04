/** auth-service rule: 12–128 characters, 3 of 4 character classes, not recent or common. */
export function passwordChecks(pw: string) {
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((re) => re.test(pw)).length;
  return [
    { label: '12 to 128 characters', ok: pw.length >= 12 && pw.length <= 128 },
    { label: '3 of: lowercase, uppercase, digit, symbol', ok: classes >= 3 },
  ];
}

export const passwordOk = (pw: string) => passwordChecks(pw).every((c) => c.ok);
