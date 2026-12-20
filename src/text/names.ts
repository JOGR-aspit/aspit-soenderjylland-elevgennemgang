// Danish text about a person's name that several forms show.

/** Why a typed name is refused when it is too long. */
export function nameTooLongText(maxChars: number): string {
  return `Navnet er for langt. Det må højst være ${String(maxChars)} tegn.`;
}
