import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { formatBrazilianCurrency, formatBrazilianNumber, fetchPTAXRate } from "@/lib/utils";

type SwapType = "IRS" | "CCS" | "BRL";

export const SwapCalculator = () => {
  const [swapType, setSwapType] = useState<SwapType>("IRS");
  const [currency, setCurrency] = useState<string>("USD");
  const [notionalAmount, setNotionalAmount] = useState<string>("10000000");
  const [notionalBRL, setNotionalBRL] = useState<number>(0);
  const [ptaxRate, setPtaxRate] = useState<number>(0);
  const [loadingPTAX, setLoadingPTAX] = useState(false);
  const [notionalAmountForeign, setNotionalAmountForeign] = useState<string>("50000000");
  const [spotRate, setSpotRate] = useState<string>("5.0");
  const [fixedRate, setFixedRate] = useState<string>("3.5");
  const [floatingRate, setFloatingRate] = useState<string>("3.75");
  const [fixedRateForeign, setFixedRateForeign] = useState<string>("13.75");
  const [floatingRateForeign, setFloatingRateForeign] = useState<string>("14.0");
  const [paymentFrequency, setPaymentFrequency] = useState<string>("maturity");
  const [tenor, setTenor] = useState<string>("5");

  const [results, setResults] = useState({
    fixedLegPayment: 0,
    floatingLegPayment: 0,
    netCashFlow: 0,
    netCashFlowBRL: 0,
    totalPayments: 0,
    fixedLegPaymentForeign: 0,
    floatingLegPaymentForeign: 0,
    netCashFlowForeign: 0,
  });

  // Fetch PTAX on mount and when currency changes
  useEffect(() => {
    const loadPTAX = async () => {
      setLoadingPTAX(true);
      const rate = await fetchPTAXRate(currency);
      setPtaxRate(rate);
      const notional = parseFloat(notionalAmount) || 0;
      setNotionalBRL(notional * rate);
      setLoadingPTAX(false);
    };
    loadPTAX();
  }, [currency]);

  // Calculate BRL notional
  useEffect(() => {
    const notional = parseFloat(notionalAmount) || 0;
    const brlValue = notional * ptaxRate;
    setNotionalBRL(brlValue);
  }, [notionalAmount, ptaxRate]);

  useEffect(() => {
    const notional = parseFloat(notionalAmount) || 0;
    const fixed = parseFloat(fixedRate) || 0;
    const floating = parseFloat(floatingRate) || 0;
    const years = parseFloat(tenor) || 0;

    let periodsPerYear = 1;
    let totalPeriods = 1;
    
    switch (paymentFrequency) {
      case "maturity":
        periodsPerYear = 1 / years; // Only at maturity
        totalPeriods = 1;
        break;
      case "annual":
        periodsPerYear = 1;
        totalPeriods = years;
        break;
      case "semiannual":
        periodsPerYear = 2;
        totalPeriods = years * 2;
        break;
      case "quarterly":
        periodsPerYear = 4;
        totalPeriods = years * 4;
        break;
      case "monthly":
        periodsPerYear = 12;
        totalPeriods = years * 12;
        break;
    }
    
    const fixedPaymentPerPeriod = (notional * (fixed / 100)) / periodsPerYear;
    const floatingPaymentPerPeriod = (notional * (floating / 100)) / periodsPerYear;
    const netPerPeriod = floatingPaymentPerPeriod - fixedPaymentPerPeriod;
    const netPerPeriodBRL = netPerPeriod * ptaxRate;

    let fixedPaymentForeign = 0;
    let floatingPaymentForeign = 0;
    let netPerPeriodForeign = 0;

    if (swapType === "CCS") {
      const notionalForeign = parseFloat(notionalAmountForeign) || 0;
      const fixedForeign = parseFloat(fixedRateForeign) || 0;
      const floatingForeign = parseFloat(floatingRateForeign) || 0;
      
      fixedPaymentForeign = (notionalForeign * (fixedForeign / 100)) / periodsPerYear;
      floatingPaymentForeign = (notionalForeign * (floatingForeign / 100)) / periodsPerYear;
      netPerPeriodForeign = floatingPaymentForeign - fixedPaymentForeign;
    }

    setResults({
      fixedLegPayment: parseFloat(fixedPaymentPerPeriod.toFixed(2)),
      floatingLegPayment: parseFloat(floatingPaymentPerPeriod.toFixed(2)),
      netCashFlow: parseFloat(netPerPeriod.toFixed(2)),
      netCashFlowBRL: parseFloat(netPerPeriodBRL.toFixed(2)),
      totalPayments: parseFloat(totalPeriods.toFixed(0)),
      fixedLegPaymentForeign: parseFloat(fixedPaymentForeign.toFixed(2)),
      floatingLegPaymentForeign: parseFloat(floatingPaymentForeign.toFixed(2)),
      netCashFlowForeign: parseFloat(netPerPeriodForeign.toFixed(2)),
    });
  }, [swapType, notionalAmount, notionalAmountForeign, fixedRate, floatingRate, fixedRateForeign, floatingRateForeign, paymentFrequency, tenor, ptaxRate]);

  return (
    <div className="w-full max-w-4xl mx-auto space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Swap Calculator</CardTitle>
          <CardDescription>
            Calculate IRS, CCS, and BRL swap payments and cash flows
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {loadingPTAX && (
            <Alert>
              <AlertDescription>
                Loading current PTAX rate from BCB...
              </AlertDescription>
            </Alert>
          )}

          <div className="space-y-2">
            <Label htmlFor="swapType">Swap Type</Label>
            <Select value={swapType} onValueChange={(value) => setSwapType(value as SwapType)}>
              <SelectTrigger id="swapType">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="IRS">IRS - Interest Rate Swap</SelectItem>
                <SelectItem value="CCS">CCS - Cross Currency Swap</SelectItem>
                <SelectItem value="BRL">BRL Swap</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">
              {swapType === "IRS" && "Exchange fixed and floating rate payments in same currency"}
              {swapType === "CCS" && "Exchange principal and interest payments in different currencies"}
              {swapType === "BRL" && "Brazilian Real interest rate swap"}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {swapType !== "BRL" && (
              <div className="space-y-2">
                <Label htmlFor="currency">Foreign Currency</Label>
                <Select value={currency} onValueChange={setCurrency}>
                  <SelectTrigger id="currency">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="USD">USD - US Dollar</SelectItem>
                    <SelectItem value="EUR">EUR - Euro</SelectItem>
                    <SelectItem value="JPY">JPY - Japanese Yen</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="notional">
                Notional Amount ({swapType === "BRL" ? "BRL" : currency})
              </Label>
              <Input
                id="notional"
                type="number"
                value={notionalAmount}
                onChange={(e) => setNotionalAmount(e.target.value)}
                placeholder="10000000"
              />
            </div>

            {swapType !== "BRL" && (
              <div className="space-y-2 md:col-span-2">
                <Label>Notional in BRL (PTAX: {formatBrazilianNumber(ptaxRate, 4)})</Label>
                <div className="text-2xl font-bold text-primary">
                  {formatBrazilianCurrency(notionalBRL, 'BRL')}
                </div>
                {ptaxRate > 0 && (
                  <p className="text-xs text-success">✓ Using current PTAX rate from BCB</p>
                )}
              </div>
            )}

            {swapType === "CCS" && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="notionalForeign">Notional Amount (BRL)</Label>
                  <Input
                    id="notionalForeign"
                    type="number"
                    value={notionalAmountForeign}
                    onChange={(e) => setNotionalAmountForeign(e.target.value)}
                    placeholder="50000000"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="spotRate">Spot Exchange Rate (BRL/USD)</Label>
                  <Input
                    id="spotRate"
                    type="number"
                    step="0.0001"
                    value={spotRate}
                    onChange={(e) => setSpotRate(e.target.value)}
                    placeholder="5.0000"
                  />
                </div>
              </>
            )}

            <div className="space-y-2">
              <Label htmlFor="tenor">Tenor (Years)</Label>
              <Input
                id="tenor"
                type="number"
                value={tenor}
                onChange={(e) => setTenor(e.target.value)}
                placeholder="5"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="fixedRate">
                Fixed Rate {swapType === "CCS" ? `(${currency})` : swapType === "BRL" ? "(BRL)" : `(${currency})`} (%)
              </Label>
              <Input
                id="fixedRate"
                type="number"
                step="0.01"
                value={fixedRate}
                onChange={(e) => setFixedRate(e.target.value)}
                placeholder="3.5"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="floatingRate">
                Floating Rate {swapType === "CCS" ? `(${currency})` : swapType === "BRL" ? "(BRL)" : `(${currency})`} (%)
              </Label>
              <Input
                id="floatingRate"
                type="number"
                step="0.01"
                value={floatingRate}
                onChange={(e) => setFloatingRate(e.target.value)}
                placeholder="3.75"
              />
            </div>

            {swapType === "CCS" && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="fixedRateForeign">Fixed Rate (BRL) (%)</Label>
                  <Input
                    id="fixedRateForeign"
                    type="number"
                    step="0.01"
                    value={fixedRateForeign}
                    onChange={(e) => setFixedRateForeign(e.target.value)}
                    placeholder="13.75"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="floatingRateForeign">Floating Rate (BRL) (%)</Label>
                  <Input
                    id="floatingRateForeign"
                    type="number"
                    step="0.01"
                    value={floatingRateForeign}
                    onChange={(e) => setFloatingRateForeign(e.target.value)}
                    placeholder="14.0"
                  />
                </div>
              </>
            )}

            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="paymentFrequency">Payment Frequency</Label>
              <Select value={paymentFrequency} onValueChange={setPaymentFrequency}>
                <SelectTrigger id="paymentFrequency">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="maturity">At Maturity</SelectItem>
                  <SelectItem value="annual">Annual</SelectItem>
                  <SelectItem value="semiannual">Semi-annual</SelectItem>
                  <SelectItem value="quarterly">Quarterly</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="border-t pt-6">
            <h3 className="text-lg font-semibold mb-4">Calculation Results</h3>
            
            {swapType !== "CCS" ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card className="bg-secondary">
                  <CardContent className="pt-6">
                    <div className="text-sm text-muted-foreground mb-1">Fixed Leg Payment</div>
                    <div className="text-2xl font-bold">
                      {formatBrazilianCurrency(results.fixedLegPayment, swapType === "BRL" ? 'BRL' : 'USD')}
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">Per period</div>
                  </CardContent>
                </Card>

                <Card className="bg-secondary">
                  <CardContent className="pt-6">
                    <div className="text-sm text-muted-foreground mb-1">Floating Leg Payment</div>
                    <div className="text-2xl font-bold">
                      {formatBrazilianCurrency(results.floatingLegPayment, swapType === "BRL" ? 'BRL' : 'USD')}
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">Per period</div>
                  </CardContent>
                </Card>

                <Card className={results.netCashFlow >= 0 ? "bg-success/10" : "bg-destructive/10"}>
                  <CardContent className="pt-6">
                    <div className="text-sm text-muted-foreground mb-1">Net Cash Flow ({swapType === "BRL" ? "BRL" : currency})</div>
                    <div className={`text-2xl font-bold ${results.netCashFlow >= 0 ? "text-success" : "text-destructive"}`}>
                      {formatBrazilianCurrency(results.netCashFlow, swapType === "BRL" ? 'BRL' : currency)}
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">Per period</div>
                  </CardContent>
                </Card>

                {swapType !== "BRL" && (
                  <Card className={results.netCashFlowBRL >= 0 ? "bg-success/10" : "bg-destructive/10"}>
                    <CardContent className="pt-6">
                      <div className="text-sm text-muted-foreground mb-1">Net Cash Flow (BRL)</div>
                      <div className={`text-2xl font-bold ${results.netCashFlowBRL >= 0 ? "text-success" : "text-destructive"}`}>
                        {formatBrazilianCurrency(results.netCashFlowBRL, 'BRL')}
                      </div>
                      <div className="text-xs text-muted-foreground mt-1">Per period</div>
                    </CardContent>
                  </Card>
                )}

                <Card className="bg-secondary">
                  <CardContent className="pt-6">
                    <div className="text-sm text-muted-foreground mb-1">Total Payments</div>
                    <div className="text-2xl font-bold">{formatBrazilianNumber(results.totalPayments)}</div>
                    <div className="text-xs text-muted-foreground mt-1">Over contract life</div>
                  </CardContent>
                </Card>
              </div>
            ) : (
              <div className="space-y-6">
                <div>
                  <h4 className="text-md font-semibold mb-3">USD Leg</h4>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <Card className="bg-secondary">
                      <CardContent className="pt-6">
                        <div className="text-sm text-muted-foreground mb-1">Fixed Leg (USD)</div>
                        <div className="text-2xl font-bold">{formatBrazilianCurrency(results.fixedLegPayment, 'USD')}</div>
                        <div className="text-xs text-muted-foreground mt-1">Per period</div>
                      </CardContent>
                    </Card>

                    <Card className="bg-secondary">
                      <CardContent className="pt-6">
                        <div className="text-sm text-muted-foreground mb-1">Floating Leg (USD)</div>
                        <div className="text-2xl font-bold">{formatBrazilianCurrency(results.floatingLegPayment, 'USD')}</div>
                        <div className="text-xs text-muted-foreground mt-1">Per period</div>
                      </CardContent>
                    </Card>

                    <Card className={results.netCashFlow >= 0 ? "bg-success/10" : "bg-destructive/10"}>
                      <CardContent className="pt-6">
                        <div className="text-sm text-muted-foreground mb-1">Net (USD)</div>
                        <div className={`text-2xl font-bold ${results.netCashFlow >= 0 ? "text-success" : "text-destructive"}`}>
                          {formatBrazilianCurrency(results.netCashFlow, 'USD')}
                        </div>
                        <div className="text-xs text-muted-foreground mt-1">Per period</div>
                      </CardContent>
                    </Card>
                  </div>
                </div>

                <div>
                  <h4 className="text-md font-semibold mb-3">BRL Leg</h4>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <Card className="bg-secondary">
                      <CardContent className="pt-6">
                        <div className="text-sm text-muted-foreground mb-1">Fixed Leg (BRL)</div>
                        <div className="text-2xl font-bold">{formatBrazilianCurrency(results.fixedLegPaymentForeign, 'BRL')}</div>
                        <div className="text-xs text-muted-foreground mt-1">Per period</div>
                      </CardContent>
                    </Card>

                    <Card className="bg-secondary">
                      <CardContent className="pt-6">
                        <div className="text-sm text-muted-foreground mb-1">Floating Leg (BRL)</div>
                        <div className="text-2xl font-bold">{formatBrazilianCurrency(results.floatingLegPaymentForeign, 'BRL')}</div>
                        <div className="text-xs text-muted-foreground mt-1">Per period</div>
                      </CardContent>
                    </Card>

                    <Card className={results.netCashFlowForeign >= 0 ? "bg-success/10" : "bg-destructive/10"}>
                      <CardContent className="pt-6">
                        <div className="text-sm text-muted-foreground mb-1">Net (BRL)</div>
                        <div className={`text-2xl font-bold ${results.netCashFlowForeign >= 0 ? "text-success" : "text-destructive"}`}>
                          {formatBrazilianCurrency(results.netCashFlowForeign, 'BRL')}
                        </div>
                        <div className="text-xs text-muted-foreground mt-1">Per period</div>
                      </CardContent>
                    </Card>
                  </div>
                </div>

                <Card className="bg-secondary">
                  <CardContent className="pt-6">
                    <div className="text-sm text-muted-foreground mb-1">Total Payments</div>
                    <div className="text-2xl font-bold">{formatBrazilianNumber(results.totalPayments)}</div>
                    <div className="text-xs text-muted-foreground mt-1">Over contract life</div>
                  </CardContent>
                </Card>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
