import { Banner } from './Banner';
import { Button } from './Button';

export const NOT_SAVED_TEXT =
  'Elevgennemgang kan ikke gemme i filen. Det, du har skrevet, er ikke gemt endnu. Lad programmet stå åbent, og vælg Prøv igen.';

/** Under the header while a save has failed (DESIGN.md Save Status). */
export function SaveBanner({ onRetry }: { onRetry: () => void }) {
  return (
    <Banner
      tone="problem"
      action={<Button onClick={onRetry}>Prøv igen</Button>}
    >
      <p>{NOT_SAVED_TEXT}</p>
    </Banner>
  );
}
