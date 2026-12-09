import { PiggyBank, Scale, TrendingDown, TrendingUp } from "lucide-react";
import { useEffect } from "react";

import OsAppPage from "@/components/os/OsAppPage";
import { TOUR_TARGETS } from "@/components/os/tour/tourTargets";
import { reportTourAppMounted } from "@/components/os/tour/useSceneReadiness";
import TreasuryCategoryBreakdown, {
  type SpendingCategory,
  summariseSpending,
} from "@/components/os/treasury/TreasuryCategoryBreakdown";
import TreasuryControlExplainer from "@/components/os/treasury/TreasuryControlExplainer";
import TreasuryMetricCard from "@/components/os/treasury/TreasuryMetricCard";
import TreasuryTransactionList from "@/components/os/treasury/TreasuryTransactionList";
import {
  formatGuardianAmount,
  guardianBudgetTotal,
  guardianDemoLabel,
  guardianTreasuryBudget,
  useGuardianDemoActive,
} from "@/data/guardianProgramDemo";
import {
  sampleNation,
  sampleTransactions,
  sampleTreasurySummary,
} from "@/data/sampleNation";

const guardianBudgetCategories: SpendingCategory[] = guardianTreasuryBudget.map(
  (line) => ({
    category: line.label,
    amount: line.amount,
    share: guardianBudgetTotal === 0 ? 0 : line.amount / guardianBudgetTotal,
  }),
);

/**
 * The isolated, simulated Guardian Program budget: six lines totalling
 * $500,000. Shown only during the guided Discovery; no funds move.
 */
export function GuardianTreasuryDemo() {
  useEffect(() => {
    reportTourAppMounted("treasury");
    return () => reportTourAppMounted("treasury", false);
  }, []);

  return (
    <div className="space-y-4" data-ocid="os.treasury.guardian_demo">
      <p
        role="note"
        data-ocid="os.treasury.guardian_demo_label"
        className="rounded-md border border-dashed border-accent bg-accent/10 px-3 py-2 text-xs font-medium text-accent-foreground"
      >
        {guardianDemoLabel}
      </p>
      <dl className="grid grid-cols-1 gap-4">
        <TreasuryMetricCard
          id="guardian_total"
          label="Approved budget (simulated)"
          value={guardianBudgetTotal}
          note={`The Guardian Program's ${formatGuardianAmount(guardianBudgetTotal)} plan. No real funds.`}
          icon={PiggyBank}
          tone="balance"
        />
      </dl>
      <section
        data-tour-target={TOUR_TARGETS.treasuryBudgetChart}
        aria-label="Guardian Program budget"
        className="shell-panel space-y-3 p-4"
      >
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="font-display text-lg font-medium text-foreground">
            Where the money goes
          </h3>
          <span className="text-tabular shrink-0 text-sm font-semibold text-foreground">
            {formatGuardianAmount(guardianBudgetTotal)}
          </span>
        </div>
        <TreasuryCategoryBreakdown categories={guardianBudgetCategories} />
      </section>
    </div>
  );
}

/**
 * The Treasury app: the sample Nation's balance, income and spending, a
 * transaction ledger, a breakdown of spending by category, and a plain-language
 * explanation of how a Nation would eventually control its own treasury.
 */
export default function TreasuryAppPage() {
  const spendingByCategory = summariseSpending(sampleTransactions);
  const demoActive = useGuardianDemoActive();

  if (demoActive) {
    return (
      <OsAppPage appKey="treasury">
        <div className="space-y-6">
          <header className="space-y-2">
            <p className="text-stamp text-accent">Treasury</p>
            <h2 className="font-display text-2xl font-medium tracking-tight text-foreground">
              Guardian Program budget
            </h2>
            <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
              How the approved plan is split, line by line. Every figure is
              simulated.
            </p>
            <div className="rule-accent" />
          </header>
          <GuardianTreasuryDemo />
        </div>
      </OsAppPage>
    );
  }

  return (
    <OsAppPage appKey="treasury">
      <div className="space-y-6">
        <header className="space-y-2">
          <p className="text-stamp text-accent">Treasury</p>
          <h2 className="font-display text-2xl font-medium tracking-tight text-foreground">
            {sampleNation.name} treasury
          </h2>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            The Nation's income, spending and balance, with a transparent
            transaction ledger. Every figure below is simulated sample data.
          </p>
          <div className="rule-accent" />
        </header>

        <dl
          data-ocid="os.treasury.metrics"
          className="grid grid-cols-1 gap-4 sm:grid-cols-3"
        >
          <TreasuryMetricCard
            id="income"
            label="Total income"
            value={sampleTreasurySummary.totalIncome}
            note="Grants and services received in the sample ledger."
            icon={TrendingUp}
            tone="income"
          />
          <TreasuryMetricCard
            id="expense"
            label="Total expense"
            value={sampleTreasurySummary.totalExpense}
            note="Research and operations spending in the sample ledger."
            icon={TrendingDown}
            tone="expense"
          />
          <TreasuryMetricCard
            id="balance"
            label="Balance"
            value={sampleTreasurySummary.balance}
            note="Income less expense across the sample transactions."
            icon={Scale}
            tone="balance"
          />
        </dl>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section
            data-ocid="os.treasury.transactions_section"
            aria-label="Transactions"
            className="shell-panel space-y-3 p-4"
          >
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="font-display text-lg font-medium text-foreground">
                Transactions
              </h3>
              <span className="text-stamp shrink-0 text-muted-foreground">
                {sampleTreasurySummary.transactionCount} entries
              </span>
            </div>
            <TreasuryTransactionList transactions={sampleTransactions} />
          </section>

          <section
            data-ocid="os.treasury.spending_section"
            aria-label="Spending by category"
            className="shell-panel space-y-3 p-4"
          >
            <div className="space-y-1">
              <h3 className="font-display text-lg font-medium text-foreground">
                Spending by category
              </h3>
              <p className="text-sm text-muted-foreground">
                How the sample Nation's spending is distributed.
              </p>
            </div>
            <TreasuryCategoryBreakdown categories={spendingByCategory} />
          </section>
        </div>

        <TreasuryControlExplainer />
      </div>
    </OsAppPage>
  );
}
