import { Illustration, PageHeader } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

export function ComingSoon({
  title,
  text,
  phase,
  illustration,
  bullets,
}: {
  title: string;
  text: string;
  phase: number;
  illustration: string;
  bullets: string[];
}) {
  return (
    <div className="stagger space-y-6">
      <PageHeader title={title} />
      <Card className="overflow-hidden rounded-3xl">
        <CardContent className="grid items-center gap-6 py-6 md:grid-cols-2 md:py-10">
          <Illustration name={illustration} className="mx-auto w-64 md:w-80 animate-float" />
          <div className="space-y-4 text-center md:text-left">
            <Badge className="bg-amber-100 text-amber-800">Coming in Phase {phase}</Badge>
            <p className="text-lg font-semibold">{text}</p>
            <ul className="space-y-2 text-sm text-muted-foreground">
              {bullets.map((b) => (
                <li key={b} className="flex items-center justify-center gap-2 md:justify-start">
                  <span className="size-1.5 rounded-full bg-primary" /> {b}
                </li>
              ))}
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
