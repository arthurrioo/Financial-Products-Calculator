import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatBrazilianCurrency, formatBrazilianNumber } from "@/lib/utils";
import { Alert, AlertDescription } from "@/components/ui/alert";

export const FuturesCalculator = () => {
  const [isBrazilian, setIsBrazilian] = useState<boolean>(false);
  const [b3Contract, setB3Contract] = useState<string>("");
  const [contractSize, setContractSize] = useState<string>("100");
  const [numberOfContracts, setNumberOfContracts] = useState<string>("10");
  const [entryPrice, setEntryPrice] = useState<string>("50000");
  const [exitPrice, setExitPrice] = useState<string>("52000");
  const [marginRequirement, setMarginRequirement] = useState<string>("10");

  const [results, setResults] = useState({
    totalContractValue: 0,
    profitLoss: 0,
    profitLossPercentage: 0,
    requiredMargin: 0,
    returnOnMargin: 0,
  });

  useEffect(() => {
    const size = parseFloat(contractSize) || 0;
    const contracts = parseFloat(numberOfContracts) || 0;
    const entry = parseFloat(entryPrice) || 0;
    const exit = parseFloat(exitPrice) || 0;
    const marginPct = parseFloat(marginRequirement) || 0;

    const totalValue = size * contracts * entry;
    const profitLoss = size * contracts * (exit - entry);
    const profitLossPct = entry > 0 ? ((exit - entry) / entry) * 100 : 0;
    const requiredMargin = (totalValue * marginPct) / 100;
    const returnOnMargin = requiredMargin > 0 ? (profitLoss / requiredMargin) * 100 : 0;

    setResults({
      totalContractValue: parseFloat(totalValue.toFixed(2)),
      profitLoss: parseFloat(profitLoss.toFixed(2)),
      profitLossPercentage: parseFloat(profitLossPct.toFixed(2)),
      requiredMargin: parseFloat(requiredMargin.toFixed(2)),
      returnOnMargin: parseFloat(returnOnMargin.toFixed(2)),
    });
  }, [contractSize, numberOfContracts, entryPrice, exitPrice, marginRequirement]);

  const formatPercentage = (value: number) => {
    return `${value >= 0 ? '+' : ''}${formatBrazilianNumber(value)}%`;
  };

  // B3 common futures contracts (sample data - in production, this would come from an API)
  const b3Contracts = [
    { code: "DI1F26", name: "DI1 - One-Day Interbank Deposit Jan/26", size: 1, currentPrice: 95500 },
    { code: "DOLH25", name: "DOL - Dólar Cheio Mar/25", size: 50000, currentPrice: 60500 },
    { code: "WDOH25", name: "WDO - Mini Dólar Mar/25", size: 10000, currentPrice: 60500 },
    { code: "DDIF26", name: "DDI - Cupom Cambial Jan/26", size: 1, currentPrice: 102000 },
    { code: "DR1F26", name: "DR1 - Taxa de Câmbio Jan/26", size: 50000, currentPrice: 1000 },
    { code: "INDH25", name: "IND - Índice Bovespa Cheio Mar/25", size: 1, currentPrice: 125000 },
    { code: "WING25", name: "WIN - Mini Índice Mar/25", size: 0.2, currentPrice: 125000 },
    { code: "FRCF26", name: "FRC - Commodity Rate Jan/26", size: 1000, currentPrice: 4500 },
    { code: "FRP0F26", name: "FRP0 - Commodity Price 0 Jan/26", size: 1000, currentPrice: 3800 },
    { code: "FRP1F26", name: "FRP1 - Commodity Price 1 Jan/26", size: 1000, currentPrice: 4200 },
  ];

  useEffect(() => {
    if (isBrazilian && b3Contract) {
      const contract = b3Contracts.find(c => c.code === b3Contract);
      if (contract) {
        setContractSize(contract.size.toString());
        setEntryPrice(contract.currentPrice.toString());
      }
    }
  }, [isBrazilian, b3Contract]);

  return (
    <div className="w-full max-w-4xl mx-auto space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Futures Calculator</CardTitle>
          <CardDescription>
            Calculate futures contract P&L, margin requirements, and returns
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center space-x-2 mb-4">
            <Checkbox 
              id="isBrazilian" 
              checked={isBrazilian}
              onCheckedChange={(checked) => setIsBrazilian(checked === true)}
            />
            <Label htmlFor="isBrazilian" className="cursor-pointer">
              Brazilian B3 Futures
            </Label>
          </div>

          {isBrazilian && (
            <>
              <Alert>
                <AlertDescription>
                  Note: B3 does not provide a public API. The prices shown are sample data for demonstration purposes. 
                  In production, integrate with a market data provider or Bloomberg API.
                </AlertDescription>
              </Alert>
              
              <div className="space-y-2">
                <Label htmlFor="b3Contract">B3 Contract</Label>
                <Select value={b3Contract} onValueChange={setB3Contract}>
                  <SelectTrigger id="b3Contract">
                    <SelectValue placeholder="Select a B3 contract" />
                  </SelectTrigger>
                  <SelectContent>
                    {b3Contracts.map((contract) => (
                      <SelectItem key={contract.code} value={contract.code}>
                        {contract.code} - {contract.name} (R$ {formatBrazilianNumber(contract.currentPrice)})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label htmlFor="contractSize">Contract Size</Label>
              <Input
                id="contractSize"
                type="number"
                value={contractSize}
                onChange={(e) => setContractSize(e.target.value)}
                placeholder="100"
                disabled={isBrazilian && !!b3Contract}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="numberOfContracts">Number of Contracts</Label>
              <Input
                id="numberOfContracts"
                type="number"
                value={numberOfContracts}
                onChange={(e) => setNumberOfContracts(e.target.value)}
                placeholder="10"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="entryPrice">{isBrazilian ? "Entry Price (BRL)" : "Entry Price (USD)"}</Label>
              <Input
                id="entryPrice"
                type="number"
                step="0.01"
                value={entryPrice}
                onChange={(e) => setEntryPrice(e.target.value)}
                placeholder="50000"
                disabled={isBrazilian && !!b3Contract}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="exitPrice">{isBrazilian ? "Exit Price (BRL)" : "Exit Price (USD)"}</Label>
              <Input
                id="exitPrice"
                type="number"
                step="0.01"
                value={exitPrice}
                onChange={(e) => setExitPrice(e.target.value)}
                placeholder="52000"
              />
            </div>

            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="marginRequirement">Margin Requirement (%)</Label>
              <Input
                id="marginRequirement"
                type="number"
                step="0.1"
                value={marginRequirement}
                onChange={(e) => setMarginRequirement(e.target.value)}
                placeholder="10"
              />
            </div>
          </div>

          <div className="border-t pt-6">
            <h3 className="text-lg font-semibold mb-4">Calculation Results</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card className="bg-secondary">
                <CardContent className="pt-6">
                  <div className="text-sm text-muted-foreground mb-1">Total Contract Value</div>
                  <div className="text-2xl font-bold">
                    {formatBrazilianCurrency(results.totalContractValue, isBrazilian ? 'BRL' : 'USD')}
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-secondary">
                <CardContent className="pt-6">
                  <div className="text-sm text-muted-foreground mb-1">Required Margin</div>
                  <div className="text-2xl font-bold">
                    {formatBrazilianCurrency(results.requiredMargin, isBrazilian ? 'BRL' : 'USD')}
                  </div>
                </CardContent>
              </Card>

              <Card className={results.profitLoss >= 0 ? "bg-success/10" : "bg-destructive/10"}>
                <CardContent className="pt-6">
                  <div className="text-sm text-muted-foreground mb-1">Profit/Loss</div>
                  <div className={`text-2xl font-bold ${results.profitLoss >= 0 ? "text-success" : "text-destructive"}`}>
                    {formatBrazilianCurrency(results.profitLoss, isBrazilian ? 'BRL' : 'USD')}
                  </div>
                  <div className={`text-sm ${results.profitLoss >= 0 ? "text-success" : "text-destructive"}`}>
                    {formatPercentage(results.profitLossPercentage)}
                  </div>
                </CardContent>
              </Card>

              <Card className={results.returnOnMargin >= 0 ? "bg-success/10" : "bg-destructive/10"}>
                <CardContent className="pt-6">
                  <div className="text-sm text-muted-foreground mb-1">Return on Margin</div>
                  <div className={`text-2xl font-bold ${results.returnOnMargin >= 0 ? "text-success" : "text-destructive"}`}>
                    {formatPercentage(results.returnOnMargin)}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
