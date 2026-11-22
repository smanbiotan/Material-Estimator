import { CalculatorCards } from "@/components/CalculatorCards";

export const metadata = { title: "Calculators" };

export default function CalculatorsPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Calculators</h1>
      <CalculatorCards />
    </div>
  );
}
