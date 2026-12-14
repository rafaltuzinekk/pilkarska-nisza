import Link from "next/link";
import { ArrowLeft } from "lucide-react";

interface PlaceholderScreenProps {
  title: string;
  message: string;
}

/** Tymczasowy ekran dla tras, które powstaną w kolejnych sesjach — żaden link nie kończy się 404. */
export function PlaceholderScreen({ title, message }: PlaceholderScreenProps) {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-8 sm:px-5 md:py-12">
      <div className="flex flex-col gap-3 rounded-2xl border border-dashed border-border px-5 py-10 md:px-8 md:py-14">
        <h1 className="font-display text-3xl font-extrabold tracking-tight font-condensed md:text-4xl">
          {title}
        </h1>
        <p className="max-w-prose text-muted-foreground">{message}</p>
        <Link
          href="/"
          className="mt-4 inline-flex w-fit items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-medium outline-none transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowLeft className="size-4" />
          Wróć do gier
        </Link>
      </div>
    </div>
  );
}
