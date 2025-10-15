import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { NDFCalculator } from "@/components/NDFCalculator";
import { SwapCalculator } from "@/components/SwapCalculator";
import { FuturesCalculator } from "@/components/FuturesCalculator";
import { BrazilianFixedIncomeCalculator } from "@/components/BrazilianFixedIncomeCalculator";
import { SOFRSwapCalculator } from "@/components/SOFRSwapCalculator";
import { Calculator, TrendingUp, RefreshCw, Landmark } from "lucide-react";

const Index = () => {
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="container mx-auto px-4 py-6">
          <div className="flex items-center gap-3">
            <Calculator className="h-8 w-8 text-primary" />
            <div>
              <h1 className="text-3xl font-bold text-foreground">Financial Calculator</h1>
              <p className="text-sm text-muted-foreground">Professional Derivatives & Fixed Income Calculator</p>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <Tabs defaultValue="ndf" className="w-full">
          <TabsList className="grid w-full max-w-4xl mx-auto grid-cols-2 md:grid-cols-5 mb-8">
            <TabsTrigger value="ndf" className="flex items-center gap-2">
              <Calculator className="h-4 w-4" />
              NDF
            </TabsTrigger>
            <TabsTrigger value="swap" className="flex items-center gap-2">
              <RefreshCw className="h-4 w-4" />
              Swap
            </TabsTrigger>
            <TabsTrigger value="sofr" className="flex items-center gap-2">
              <RefreshCw className="h-4 w-4" />
              Swap SOFR
            </TabsTrigger>
            <TabsTrigger value="futures" className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4" />
              Futures
            </TabsTrigger>
            <TabsTrigger value="brazilian" className="flex items-center gap-2">
              <Landmark className="h-4 w-4" />
              Brazilian FI
            </TabsTrigger>
          </TabsList>

          <TabsContent value="ndf" className="mt-0">
            <NDFCalculator />
          </TabsContent>

          <TabsContent value="swap" className="mt-0">
            <SwapCalculator />
          </TabsContent>

          <TabsContent value="sofr" className="mt-0">
            <SOFRSwapCalculator />
          </TabsContent>

          <TabsContent value="futures" className="mt-0">
            <FuturesCalculator />
          </TabsContent>

          <TabsContent value="brazilian" className="mt-0">
            <BrazilianFixedIncomeCalculator />
          </TabsContent>
        </Tabs>
      </main>

      <footer className="border-t mt-12">
        <div className="container mx-auto px-4 py-6 text-center text-sm text-muted-foreground">
          <p>Professional derivatives calculator for financial analysis</p>
        </div>
      </footer>
    </div>
  );
};

export default Index;
