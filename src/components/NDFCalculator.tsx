import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { formatBrazilianCurrency, formatBrazilianNumber, calculateBusinessDays, calculateCalendarDays, addBusinessDays, addCalendarDays, fetchPTAXRate } from "@/lib/utils";

export const NDFCalculator = () => {
  const [isAsian, setIsAsian] = useState<boolean>(false);
  const [currency, setCurrency] = useState<string>("USD");
  const [notionalAmount, setNotionalAmount] = useState<string>("1000000");
  const [notionalBRL, setNotionalBRL] = useState<number>(0);
  const [ptaxRate, setPtaxRate] = useState<number>(0);
  const [forwardRate, setForwardRate] = useState<string>("5.80");
  const [fixingSpotRate, setFixingSpotRate] = useState<string>("5.75");
  const [asianSpotRates, setAsianSpotRates] = useState<string>("5.75, 5.78, 5.82, 5.81");
  const [dayCountConvention, setDayCountConvention] = useState<string>("business");
  const [position, setPosition] = useState<string>("long");
  const [useManualDays, setUseManualDays] = useState<boolean>(true);
  const [contractDays, setContractDays] = useState<string>("90");
  const [fixingDate, setFixingDate] = useState<string>("");
  const [settlementDate, setSettlementDate] = useState<string>("");
  const [loadingPTAX, setLoadingPTAX] = useState(false);

  const [results, setResults] = useState({
    forwardPoints: 0,
    settlementAmountFX: 0,
    settlementAmountBRL: 0,
    profitLossBRL: 0,
  });

  useEffect(() => {
    // Auto-calculate dates or days based on input
    if (!useManualDays && fixingDate && settlementDate) {
      const fixing = new Date(fixingDate);
      const settlement = new Date(settlementDate);
      
      const days = dayCountConvention === "business" 
        ? calculateBusinessDays(fixing, settlement)
        : calculateCalendarDays(fixing, settlement);
      
      setContractDays(days.toString());
    } else if (useManualDays && contractDays && fixingDate) {
      const fixing = new Date(fixingDate);
      const days = parseInt(contractDays) || 0;
      
      const settlement = dayCountConvention === "business"
        ? addBusinessDays(fixing, days)
        : addCalendarDays(fixing, days);
      
      setSettlementDate(settlement.toISOString().split('T')[0]);
    }
  }, [fixingDate, settlementDate, contractDays, dayCountConvention, useManualDays]);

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

  // Calculate BRL notional whenever foreign notional changes
  useEffect(() => {
    const notional = parseFloat(notionalAmount) || 0;
    const brlValue = notional * ptaxRate;
    setNotionalBRL(brlValue);
  }, [notionalAmount, ptaxRate]);

  useEffect(() => {
    const notional = parseFloat(notionalAmount) || 0;
    const forward = parseFloat(forwardRate) || 0;
    
    let fixing = 0;
    
    if (isAsian) {
      // Calculate average of spot rates for Asian NDF
      const rates = asianSpotRates.split(',').map(r => parseFloat(r.trim())).filter(r => !isNaN(r));
      if (rates.length > 0) {
        fixing = rates.reduce((sum, rate) => sum + rate, 0) / rates.length;
      }
    } else {
      fixing = parseFloat(fixingSpotRate) || 0;
    }

    const forwardPoints = (forward - fixing) * 10000;
    const settlementAmountFX = notional / fixing;
    const settlementAmountBRL = settlementAmountFX * ptaxRate;
    
    // Profit/Loss calculation in BRL
    // If bank is long (bought FX), profit when spot < forward (pays less BRL)
    // If bank is short (sold FX), profit when spot > forward (receives more BRL)
    let profitLossBRL = 0;
    if (position === "long") {
      // Long: bought FX at forward, settles at fixing
      // P&L = Notional * (Forward - Fixing) in BRL terms
      profitLossBRL = notional * (forward - fixing);
    } else {
      // Short: sold FX at forward, settles at fixing
      // P&L = Notional * (Fixing - Forward) in BRL terms
      profitLossBRL = notional * (fixing - forward);
    }

    setResults({
      forwardPoints: parseFloat(forwardPoints.toFixed(2)),
      settlementAmountFX: parseFloat(settlementAmountFX.toFixed(2)),
      settlementAmountBRL: parseFloat(settlementAmountBRL.toFixed(2)),
      profitLossBRL: parseFloat(profitLossBRL.toFixed(2)),
    });
  }, [notionalAmount, fixingSpotRate, forwardRate, position, isAsian, asianSpotRates, ptaxRate]);


  return (
    <div className="w-full max-w-4xl mx-auto space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>NDF Calculator</CardTitle>
          <CardDescription>
            Calculate Non-Deliverable Forward settlements and profit/loss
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

          <div className="flex items-center space-x-2 mb-4">
            <Checkbox 
              id="isAsian" 
              checked={isAsian}
              onCheckedChange={(checked) => setIsAsian(checked === true)}
            />
            <Label htmlFor="isAsian" className="cursor-pointer">
              Asian NDF (Average Spot Rate)
            </Label>
          </div>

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
              <Label htmlFor="notional">Notional Amount ({currency})</Label>
              <Input
                id="notional"
                type="number"
                value={notionalAmount}
                onChange={(e) => setNotionalAmount(e.target.value)}
                placeholder="1000000"
              />
            </div>

            <div className="space-y-2 md:col-span-2">
              <Label>Notional in BRL (PTAX: {formatBrazilianNumber(ptaxRate, 4)})</Label>
              <div className="text-2xl font-bold text-primary">
                {formatBrazilianCurrency(notionalBRL, 'BRL')}
              </div>
              {ptaxRate > 0 && (
                <p className="text-xs text-success">✓ Using current PTAX rate from BCB</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="position">Bank Position</Label>
              <Select value={position} onValueChange={setPosition}>
                <SelectTrigger id="position">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="long">Long (Bought USD)</SelectItem>
                  <SelectItem value="short">Short (Sold USD)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="forwardRate">Forward Rate (BRL/{currency})</Label>
              <Input
                id="forwardRate"
                type="number"
                step="0.0001"
                value={forwardRate}
                onChange={(e) => setForwardRate(e.target.value)}
                placeholder="5.8000"
              />
            </div>

            {!isAsian ? (
              <div className="space-y-2">
                <Label htmlFor="fixingSpotRate">Fixing Spot Rate (BRL/{currency})</Label>
                <Input
                  id="fixingSpotRate"
                  type="number"
                  step="0.0001"
                  value={fixingSpotRate}
                  onChange={(e) => setFixingSpotRate(e.target.value)}
                  placeholder="5.7500"
                />
              </div>
            ) : (
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="asianSpotRates">Spot Rates for Averaging (comma-separated)</Label>
                <Input
                  id="asianSpotRates"
                  type="text"
                  value={asianSpotRates}
                  onChange={(e) => setAsianSpotRates(e.target.value)}
                  placeholder="5.75, 5.78, 5.82, 5.81"
                />
                <p className="text-xs text-muted-foreground">
                  Enter multiple spot rates separated by commas. The average will be used as the fixing rate.
                </p>
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="dayCount">Day Count Convention</Label>
              <Select value={dayCountConvention} onValueChange={setDayCountConvention}>
                <SelectTrigger id="dayCount">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="business">Business Days</SelectItem>
                  <SelectItem value="calendar">Calendar Days</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Input Method</Label>
              <Select value={useManualDays ? "days" : "dates"} onValueChange={(v) => setUseManualDays(v === "days")}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="days">Enter Days</SelectItem>
                  <SelectItem value="dates">Enter Dates</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {useManualDays ? (
              <div className="space-y-2">
                <Label htmlFor="contractDays">Contract Days</Label>
                <Input
                  id="contractDays"
                  type="number"
                  value={contractDays}
                  onChange={(e) => setContractDays(e.target.value)}
                  placeholder="90"
                />
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <Label htmlFor="fixingDate">Fixing Date</Label>
                  <Input
                    id="fixingDate"
                    type="date"
                    value={fixingDate}
                    onChange={(e) => setFixingDate(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="settlementDate">Settlement Date</Label>
                  <Input
                    id="settlementDate"
                    type="date"
                    value={settlementDate}
                    onChange={(e) => setSettlementDate(e.target.value)}
                  />
                </div>
              </>
            )}

            {!useManualDays && (
              <div className="space-y-2">
                <Label>Calculated Days</Label>
                <div className="text-lg font-semibold">{contractDays} days</div>
              </div>
            )}

            {useManualDays && fixingDate && (
              <div className="space-y-2">
                <Label>Calculated Settlement Date</Label>
                <div className="text-lg font-semibold">{settlementDate || 'Enter fixing date'}</div>
              </div>
            )}
          </div>

          <div className="border-t pt-6">
            <h3 className="text-lg font-semibold mb-4">Calculation Results</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card className="bg-secondary">
                <CardContent className="pt-6">
                  <div className="text-sm text-muted-foreground mb-1">Forward Points</div>
                  <div className="text-2xl font-bold">{formatBrazilianNumber(results.forwardPoints)}</div>
                </CardContent>
              </Card>

              <Card className="bg-secondary">
                <CardContent className="pt-6">
                  <div className="text-sm text-muted-foreground mb-1">Settlement ({currency})</div>
                  <div className="text-2xl font-bold">{formatBrazilianCurrency(results.settlementAmountFX, currency)}</div>
                </CardContent>
              </Card>

              <Card className="bg-secondary">
                <CardContent className="pt-6">
                  <div className="text-sm text-muted-foreground mb-1">Settlement (BRL)</div>
                  <div className="text-2xl font-bold">{formatBrazilianCurrency(results.settlementAmountBRL, 'BRL')}</div>
                </CardContent>
              </Card>

              <Card className={results.profitLossBRL >= 0 ? "bg-success/10" : "bg-destructive/10"}>
                <CardContent className="pt-6">
                  <div className="text-sm text-muted-foreground mb-1">Profit/Loss (BRL)</div>
                  <div className={`text-2xl font-bold ${results.profitLossBRL >= 0 ? "text-success" : "text-destructive"}`}>
                    {formatBrazilianCurrency(results.profitLossBRL, 'BRL')}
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
