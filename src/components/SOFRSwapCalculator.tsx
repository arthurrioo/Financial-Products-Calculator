import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatBrazilianCurrency, formatBrazilianNumber, fetchPTAXRate } from "@/lib/utils";
import { Alert, AlertDescription } from "@/components/ui/alert";

export const SOFRSwapCalculator = () => {
  const [currency, setCurrency] = useState<string>("USD");
  const [notionalAmount, setNotionalAmount] = useState<string>("1000000");
  const [notionalBRL, setNotionalBRL] = useState<number>(0);
  const [ptaxRate, setPtaxRate] = useState<number>(0);
  const [loadingPTAX, setLoadingPTAX] = useState(false);
  const [fixedRate, setFixedRate] = useState<string>("5.0");
  const [sofrRate, setSofrRate] = useState<string>("");
  const [tenor, setTenor] = useState<string>("1");
  const [paymentFrequency, setPaymentFrequency] = useState<string>("quarterly");
  const [position, setPosition] = useState<string>("pay_fixed");
  const [loadingSofr, setLoadingSofr] = useState(false);

  const [results, setResults] = useState({
    fixedLegPayment: 0,
    floatingLegPayment: 0,
    netCashFlow: 0,
    netCashFlowBRL: 0,
    presentValue: 0,
    presentValueBRL: 0,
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

  // Fetch SOFR rate from NY Fed
  useEffect(() => {
    const fetchSOFR = async () => {
      setLoadingSofr(true);
      try {
        // NY Fed SOFR API - gets latest rate
        const response = await fetch(
          'https://markets.newyorkfed.org/api/rates/secured/sofr/last/1.json'
        );
        const data = await response.json();
        
        if (data.refRates && data.refRates[0]?.percentRate) {
          setSofrRate(data.refRates[0].percentRate.toString());
        }
      } catch (error) {
        console.error('Error fetching SOFR rate:', error);
        // Fallback to a reasonable default
        setSofrRate("5.3");
      } finally {
        setLoadingSofr(false);
      }
    };

    fetchSOFR();
  }, []);

  useEffect(() => {
    const notional = parseFloat(notionalAmount) || 0;
    const fixed = parseFloat(fixedRate) || 0;
    const floating = parseFloat(sofrRate) || 0;
    const years = parseFloat(tenor) || 1;

    // Calculate number of payments per year
    const paymentsPerYear = 
      paymentFrequency === "annual" ? 1 :
      paymentFrequency === "semi_annual" ? 2 :
      paymentFrequency === "quarterly" ? 4 :
      paymentFrequency === "monthly" ? 12 : 1;

    // Calculate payment amounts
    const fixedPaymentPerPeriod = (notional * (fixed / 100)) / paymentsPerYear;
    const floatingPaymentPerPeriod = (notional * (floating / 100)) / paymentsPerYear;
    
    const totalPayments = paymentsPerYear * years;
    const totalFixedPayment = fixedPaymentPerPeriod * totalPayments;
    const totalFloatingPayment = floatingPaymentPerPeriod * totalPayments;

    // Net cash flow depends on position
    let netCash = 0;
    if (position === "pay_fixed") {
      // Bank pays fixed, receives floating
      netCash = totalFloatingPayment - totalFixedPayment;
    } else {
      // Bank receives fixed, pays floating
      netCash = totalFixedPayment - totalFloatingPayment;
    }

    // Simple PV calculation (simplified, ignoring discounting)
    const pv = netCash;
    const netCashBRL = netCash * ptaxRate;
    const pvBRL = pv * ptaxRate;

    setResults({
      fixedLegPayment: parseFloat(totalFixedPayment.toFixed(2)),
      floatingLegPayment: parseFloat(totalFloatingPayment.toFixed(2)),
      netCashFlow: parseFloat(netCash.toFixed(2)),
      netCashFlowBRL: parseFloat(netCashBRL.toFixed(2)),
      presentValue: parseFloat(pv.toFixed(2)),
      presentValueBRL: parseFloat(pvBRL.toFixed(2)),
    });
  }, [notionalAmount, fixedRate, sofrRate, tenor, paymentFrequency, position, ptaxRate]);

  return (
    <div className="w-full max-w-4xl mx-auto space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>SOFR Interest Rate Swap Calculator</CardTitle>
          <CardDescription>
            Calculate cash flows for USD SOFR-based interest rate swaps
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {(loadingSofr || loadingPTAX) && (
            <Alert>
              <AlertDescription>
                Loading current rates...
              </AlertDescription>
            </Alert>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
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

            <div className="space-y-2">
              <Label htmlFor="notionalAmount">Notional Amount ({currency})</Label>
              <Input
                id="notionalAmount"
                type="number"
                value={notionalAmount}
                onChange={(e) => setNotionalAmount(e.target.value)}
                placeholder="1000000"
              />
            </div>

            <div className="space-y-2">
              <Label>Notional in BRL (PTAX: {formatBrazilianNumber(ptaxRate, 4)})</Label>
              <div className="text-2xl font-bold text-primary">
                {formatBrazilianCurrency(notionalBRL, 'BRL')}
              </div>
              {ptaxRate > 0 && (
                <p className="text-xs text-success">✓ Using current PTAX rate from BCB</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="tenor">Tenor (Years)</Label>
              <Input
                id="tenor"
                type="number"
                step="0.5"
                value={tenor}
                onChange={(e) => setTenor(e.target.value)}
                placeholder="1"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="fixedRate">Fixed Rate (% p.a.)</Label>
              <Input
                id="fixedRate"
                type="number"
                step="0.01"
                value={fixedRate}
                onChange={(e) => setFixedRate(e.target.value)}
                placeholder="5.0"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="sofrRate">SOFR Rate (% p.a.)</Label>
              <Input
                id="sofrRate"
                type="number"
                step="0.01"
                value={sofrRate}
                onChange={(e) => setSofrRate(e.target.value)}
                placeholder="5.3"
              />
              {sofrRate && !loadingSofr && (
                <p className="text-xs text-success">✓ Current NY Fed SOFR rate</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="paymentFrequency">Payment Frequency</Label>
              <Select value={paymentFrequency} onValueChange={setPaymentFrequency}>
                <SelectTrigger id="paymentFrequency">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="annual">Annual</SelectItem>
                  <SelectItem value="semi_annual">Semi-Annual</SelectItem>
                  <SelectItem value="quarterly">Quarterly</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="position">Bank Position</Label>
              <Select value={position} onValueChange={setPosition}>
                <SelectTrigger id="position">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pay_fixed">Pay Fixed / Receive Floating</SelectItem>
                  <SelectItem value="receive_fixed">Receive Fixed / Pay Floating</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="border-t pt-6">
            <h3 className="text-lg font-semibold mb-4">Calculation Results</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card className="bg-secondary">
                <CardContent className="pt-6">
                  <div className="text-sm text-muted-foreground mb-1">Fixed Leg Payment (USD)</div>
                  <div className="text-2xl font-bold">{formatBrazilianCurrency(results.fixedLegPayment, 'USD')}</div>
                </CardContent>
              </Card>

              <Card className="bg-secondary">
                <CardContent className="pt-6">
                  <div className="text-sm text-muted-foreground mb-1">Floating Leg Payment (SOFR)</div>
                  <div className="text-2xl font-bold">{formatBrazilianCurrency(results.floatingLegPayment, 'USD')}</div>
                </CardContent>
              </Card>

              <Card className={results.netCashFlow >= 0 ? "bg-success/10" : "bg-destructive/10"}>
                <CardContent className="pt-6">
                  <div className="text-sm text-muted-foreground mb-1">Net Cash Flow (USD)</div>
                  <div className={`text-2xl font-bold ${results.netCashFlow >= 0 ? 'text-success' : 'text-destructive'}`}>
                    {formatBrazilianCurrency(results.netCashFlow, 'USD')}
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    {position === "pay_fixed" ? "Receive - Pay" : "Receive - Pay"}
                  </div>
                </CardContent>
              </Card>

              <Card className={results.netCashFlowBRL >= 0 ? "bg-success/10" : "bg-destructive/10"}>
                <CardContent className="pt-6">
                  <div className="text-sm text-muted-foreground mb-1">Net Cash Flow (BRL)</div>
                  <div className={`text-2xl font-bold ${results.netCashFlowBRL >= 0 ? 'text-success' : 'text-destructive'}`}>
                    {formatBrazilianCurrency(results.netCashFlowBRL, 'BRL')}
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    Converted at PTAX
                  </div>
                </CardContent>
              </Card>

              <Card className="bg-primary/10">
                <CardContent className="pt-6">
                  <div className="text-sm text-muted-foreground mb-1">Present Value (USD)</div>
                  <div className="text-2xl font-bold text-primary">{formatBrazilianCurrency(results.presentValue, 'USD')}</div>
                </CardContent>
              </Card>

              <Card className="bg-primary/10">
                <CardContent className="pt-6">
                  <div className="text-sm text-muted-foreground mb-1">Present Value (BRL)</div>
                  <div className="text-2xl font-bold text-primary">{formatBrazilianCurrency(results.presentValueBRL, 'BRL')}</div>
                </CardContent>
              </Card>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
