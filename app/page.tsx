import { FeaturedGame } from "@/components/home/featured-game";
import { ModeTile } from "@/components/home/mode-tile";
import { GAMES } from "@/lib/games";

const flagship = GAMES.find((game) => game.id === "nisza")!;
const otherModes = GAMES.filter((game) => game.id !== flagship.id);

export default function Home() {
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-8 px-4 py-8 md:py-14">
      <FeaturedGame game={flagship} />

      <section aria-labelledby="inne-tryby" className="flex flex-col gap-3">
        <h2 id="inne-tryby" className="px-1 text-sm font-medium text-muted-foreground">
          Inne tryby
        </h2>
        <div className="grid grid-cols-2 gap-3">
          {otherModes.map((game) => (
            <ModeTile key={game.id} game={game} />
          ))}
        </div>
      </section>
    </div>
  );
}
