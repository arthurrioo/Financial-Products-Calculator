import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatBrazilianCurrency, formatBrazilianNumber, calculateBusinessDays, calculateCalendarDays, addBusinessDays, addCalendarDays, fetchHistoricRate } from "@/lib/utils";
import { Alert, AlertDescription } from "@/components/ui/alert";

type ProductType = "CDB" | "CDI" | "LCI_LCA" | "LF" | "LF_POS" | "LFT" | "LTN" | "NTN-B" | "NTN-F" | "PRE" | "POST";
type IndexType = "CDI" | "SELIC" | "IPCA" | "OTHER";
type RateType = "percentage" | "plus";

export const BrazilianFixedIncomeCalculator = () => {
  const [productType, setProductType] = useState<ProductType>("CDB");
  const [indexType, setIndexType] = useState<IndexType>("CDI");
  const [rateType, setRateType] = useState<RateType>("percentage");
  const [investmentAmount, setInvestmentAmount] = useState<string>("10000");
  const [rate, setRate] = useState<string>("100");
  const [customIndex, setCustomIndex] = useState<string>("10");
  const [dayCountConvention, setDayCountConvention] = useState<string>("business");
  const [useManualDays, setUseManualDays] = useState<boolean>(true);
  const [days, setDays] = useState<string>("360");
  const [contractDate, setContractDate] = useState<string>("");
  const [maturityDate, setMaturityDate] = useState<string>("");
  const [cdiRate, setCdiRate] = useState<string>("13.75");
  const [selicRate, setSelicRate] = useState<string>("13.75");
  const [ipca, setIpca] = useState<string>("4.5");
  const [apiRates, setApiRates] = useState({ cdi: "", selic: "", ipca: "" });
  const [loadingRates, setLoadingRates] = useState(false);
  const [exemptIOF, setExemptIOF] = useState<boolean>(false);
  const [exemptIR, setExemptIR] = useState<boolean>(false);

  const [results, setResults] = useState({
    grossReturn: 0,
    iofTax: 0,
    irTax: 0,
    totalTax: 0,
    netReturn: 0,
    finalAmount: 0,
    returnPercentage: 0,
    annualizedReturn: 0,
  });

  // Fetch historic or current rates from Central Bank API
  useEffect(() => {
    const fetchBCBRates = async () => {
      setLoadingRates(true);
      try {
        // CDI: code 12, SELIC: code 11, IPCA: code 433
        
        if (contractDate) {
          // Fetch historic rates based on contract date
          const [cdiRate, selicRate, ipcaRate] = await Promise.all([
            fetchHistoricRate(12, contractDate),
            fetchHistoricRate(11, contractDate),
            fetchHistoricRate(433, contractDate),
          ]);

          if (cdiRate > 0) {
            setApiRates(prev => ({ ...prev, cdi: cdiRate.toString() }));
            setCdiRate(cdiRate.toString());
          }
          if (selicRate > 0) {
            setApiRates(prev => ({ ...prev, selic: selicRate.toString() }));
            setSelicRate(selicRate.toString());
          }
          if (ipcaRate > 0) {
            setApiRates(prev => ({ ...prev, ipca: ipcaRate.toString() }));
            setIpca(ipcaRate.toString());
          }
        } else {
          // Fetch current rates if no contract date
          const [cdiRes, selicRes, ipcaRes] = await Promise.all([
            fetch('https://api.bcb.gov.br/dados/serie/bcdata.sgs.12/dados/ultimos/1?formato=json'),
            fetch('https://api.bcb.gov.br/dados/serie/bcdata.sgs.11/dados/ultimos/1?formato=json'),
            fetch('https://api.bcb.gov.br/dados/serie/bcdata.sgs.433/dados/ultimos/1?formato=json'),
          ]);

          const cdiData = await cdiRes.json();
          const selicData = await selicRes.json();
          const ipcaData = await ipcaRes.json();

          if (cdiData[0]?.valor) {
            setApiRates(prev => ({ ...prev, cdi: cdiData[0].valor }));
            setCdiRate(cdiData[0].valor);
          }
          if (selicData[0]?.valor) {
            setApiRates(prev => ({ ...prev, selic: selicData[0].valor }));
            setSelicRate(selicData[0].valor);
          }
          if (ipcaData[0]?.valor) {
            setApiRates(prev => ({ ...prev, ipca: ipcaData[0].valor }));
            setIpca(ipcaData[0].valor);
          }
        }
      } catch (error) {
        console.error('Error fetching BCB rates:', error);
      } finally {
        setLoadingRates(false);
      }
    };

    fetchBCBRates();
  }, [contractDate]);

  // Auto-calculate dates or days based on input
  useEffect(() => {
    if (!useManualDays && contractDate && maturityDate) {
      const contract = new Date(contractDate);
      const maturity = new Date(maturityDate);
      
      const calculatedDays = dayCountConvention === "business" 
        ? calculateBusinessDays(contract, maturity)
        : calculateCalendarDays(contract, maturity);
      
      setDays(calculatedDays.toString());
    } else if (useManualDays && days && contractDate) {
      const contract = new Date(contractDate);
      const daysNum = parseInt(days) || 0;
      
      const calculatedMaturity = dayCountConvention === "business"
        ? addBusinessDays(contract, daysNum)
        : addCalendarDays(contract, daysNum);
      
      setMaturityDate(calculatedMaturity.toISOString().split('T')[0]);
    }
  }, [contractDate, maturityDate, days, dayCountConvention, useManualDays]);

  useEffect(() => {
    const principal = parseFloat(investmentAmount) || 0;
    const daysCount = parseFloat(days) || 0;

    let grossAmount = principal;
    let irTaxRate = 0;
    let iofTaxRate = 0;

    // Determine IR tax rate based on investment period
    if (!exemptIR && productType !== "LCI_LCA") {
      if (daysCount <= 180) irTaxRate = 22.5;
      else if (daysCount <= 360) irTaxRate = 20;
      else if (daysCount <= 720) irTaxRate = 17.5;
      else irTaxRate = 15;
    }

    // IOF calculation (decreasing from 96% to 0% over 30 days)
    if (!exemptIOF && daysCount < 30) {
      iofTaxRate = ((30 - daysCount) / 30) * 96;
    }

    // Calculate gross amount based on product type
    switch (productType) {
      case "CDB": {
        // CDI-indexed with percentage of CDI
        const dailyCdiRate = parseFloat(cdiRate) || 0;
        const percentage = parseFloat(rate) || 100;
        const effectiveDailyRate = (dailyCdiRate * percentage) / 100;
        grossAmount = principal * Math.pow(1 + effectiveDailyRate / 100, daysCount);
        break;
      }
      case "CDI": {
        // Pure CDI tracking
        const dailyCdiRate = parseFloat(cdiRate) || 0;
        grossAmount = principal * Math.pow(1 + dailyCdiRate / 100, daysCount);
        break;
      }
      case "LCI_LCA": {
        // Tax-exempt, CDI-indexed
        const dailyCdiRate = parseFloat(cdiRate) || 0;
        const percentage = parseFloat(rate) || 100;
        const effectiveDailyRate = (dailyCdiRate * percentage) / 100;
        grossAmount = principal * Math.pow(1 + effectiveDailyRate / 100, daysCount);
        break;
      }
      case "LF": {
        // Prefixed - rate is annual
        const annualRate = parseFloat(rate) || 0;
        const dailyRate = Math.pow(1 + annualRate / 100, 1 / 252) - 1;
        grossAmount = principal * Math.pow(1 + dailyRate, daysCount);
        break;
      }
      case "LF_POS": {
        // Letra Financeira Pós-fixada - indexed to CDI, Selic, IPCA, or other
        let dailyIndexRate = 0;
        
        if (indexType === "CDI") {
          dailyIndexRate = parseFloat(cdiRate) || 0;
        } else if (indexType === "SELIC") {
          dailyIndexRate = parseFloat(selicRate) || 0;
        } else if (indexType === "IPCA") {
          const annualIpca = parseFloat(ipca) || 0;
          dailyIndexRate = (Math.pow(1 + annualIpca / 100, 1 / 252) - 1) * 100;
        } else {
          const customRate = parseFloat(customIndex) || 0;
          dailyIndexRate = (Math.pow(1 + customRate / 100, 1 / 252) - 1) * 100;
        }

        const rateValue = parseFloat(rate) || 100;

        if (rateType === "percentage") {
          const effectiveDailyRate = (dailyIndexRate * rateValue) / 100;
          grossAmount = principal * Math.pow(1 + effectiveDailyRate / 100, daysCount);
        } else {
          const plusAnnualRate = rateValue;
          const plusDailyRate = (Math.pow(1 + plusAnnualRate / 100, 1 / 252) - 1) * 100;
          const effectiveDailyRate = dailyIndexRate + plusDailyRate;
          grossAmount = principal * Math.pow(1 + effectiveDailyRate / 100, daysCount);
        }
        break;
      }
      case "LFT": {
        // Selic-indexed - API returns daily rate
        const dailySelicRate = parseFloat(selicRate) || 0;
        grossAmount = principal * Math.pow(1 + dailySelicRate / 100, daysCount);
        break;
      }
      case "LTN": {
        // Prefixed - rate is annual
        const annualRate = parseFloat(rate) || 0;
        const dailyRate = Math.pow(1 + annualRate / 100, 1 / 252) - 1;
        grossAmount = principal * Math.pow(1 + dailyRate, daysCount);
        break;
      }
      case "NTN-B": {
        // IPCA + real rate
        const annualInflation = parseFloat(ipca) || 0;
        const annualRealRate = parseFloat(rate) || 0;
        const dailyInflation = Math.pow(1 + annualInflation / 100, 1 / 252) - 1;
        const dailyRealRate = Math.pow(1 + annualRealRate / 100, 1 / 252) - 1;
        const dailyCombined = (1 + dailyInflation) * (1 + dailyRealRate) - 1;
        grossAmount = principal * Math.pow(1 + dailyCombined, daysCount);
        break;
      }
      case "NTN-F": {
        // Prefixed with coupons
        const annualRate = parseFloat(rate) || 0;
        const dailyRate = Math.pow(1 + annualRate / 100, 1 / 252) - 1;
        grossAmount = principal * Math.pow(1 + dailyRate, daysCount);
        break;
      }
      case "PRE": {
        // Título Pré-fixado - rate is annual
        const annualRate = parseFloat(rate) || 0;
        const dailyRate = Math.pow(1 + annualRate / 100, 1 / 252) - 1;
        grossAmount = principal * Math.pow(1 + dailyRate, daysCount);
        break;
      }
      case "POST": {
        // Título Pós-fixado - indexed to CDI, Selic, IPCA, or other
        let dailyIndexRate = 0;
        
        if (indexType === "CDI") {
          dailyIndexRate = parseFloat(cdiRate) || 0;
        } else if (indexType === "SELIC") {
          dailyIndexRate = parseFloat(selicRate) || 0;
        } else if (indexType === "IPCA") {
          const annualIpca = parseFloat(ipca) || 0;
          dailyIndexRate = (Math.pow(1 + annualIpca / 100, 1 / 252) - 1) * 100;
        } else {
          const customRate = parseFloat(customIndex) || 0;
          dailyIndexRate = (Math.pow(1 + customRate / 100, 1 / 252) - 1) * 100;
        }

        const rateValue = parseFloat(rate) || 100;

        if (rateType === "percentage") {
          const effectiveDailyRate = (dailyIndexRate * rateValue) / 100;
          grossAmount = principal * Math.pow(1 + effectiveDailyRate / 100, daysCount);
        } else {
          const plusAnnualRate = rateValue;
          const plusDailyRate = (Math.pow(1 + plusAnnualRate / 100, 1 / 252) - 1) * 100;
          const effectiveDailyRate = dailyIndexRate + plusDailyRate;
          grossAmount = principal * Math.pow(1 + effectiveDailyRate / 100, daysCount);
        }
        break;
      }
    }

    const grossReturn = grossAmount - principal;
    
    // Calculate IOF on gross return
    const iofAmount = (grossReturn * iofTaxRate) / 100;
    const returnAfterIOF = grossReturn - iofAmount;
    
    // Calculate IR on return after IOF
    const irAmount = (returnAfterIOF * irTaxRate) / 100;
    const totalTax = iofAmount + irAmount;
    const netReturn = grossReturn - totalTax;
    const finalAmount = principal + netReturn;
    
    const returnPercentage = principal > 0 ? (netReturn / principal) * 100 : 0;
    const years = daysCount / 252;
    const annualizedReturn = years > 0 ? (Math.pow(finalAmount / principal, 1 / years) - 1) * 100 : 0;

    setResults({
      grossReturn: parseFloat(grossReturn.toFixed(2)),
      iofTax: parseFloat(iofAmount.toFixed(2)),
      irTax: parseFloat(irAmount.toFixed(2)),
      totalTax: parseFloat(totalTax.toFixed(2)),
      netReturn: parseFloat(netReturn.toFixed(2)),
      finalAmount: parseFloat(finalAmount.toFixed(2)),
      returnPercentage: parseFloat(returnPercentage.toFixed(2)),
      annualizedReturn: parseFloat(annualizedReturn.toFixed(2)),
    });
  }, [productType, indexType, rateType, investmentAmount, rate, days, cdiRate, selicRate, ipca, customIndex, exemptIOF, exemptIR]);

  const formatPercentage = (value: number) => {
    return `${formatBrazilianNumber(value)}%`;
  };

  const getProductDescription = (type: ProductType) => {
    const descriptions = {
      CDB: "Certificado de Depósito Bancário - Bank deposit certificate (CDI-indexed)",
      CDI: "Certificado de Depósito Interbancário - Interbank deposit certificate",
      LCI_LCA: "Letras de Crédito (Imobiliário/Agronegócio) - Tax-exempt credit bills",
      LF: "Letra Financeira - Financial bill (prefixed)",
      LF_POS: "Letra Financeira Pós-fixada - Post-fixed financial bill indexed to benchmark",
      LFT: "Letra Financeira do Tesouro - Treasury bill (Selic-indexed)",
      LTN: "Letra do Tesouro Nacional - Prefixed treasury note",
      "NTN-B": "Nota do Tesouro Nacional B - Inflation-indexed treasury note (IPCA + fixed)",
      "NTN-F": "Nota do Tesouro Nacional F - Prefixed treasury note with coupons",
      PRE: "Título Pré-fixado - Pre-fixed title with fixed rate",
      POST: "Título Pós-fixado - Post-fixed title indexed to benchmark",
    };
    return descriptions[type];
  };

  const showCDIField = ["CDB", "LCI_LCA", "CDI"].includes(productType) || ((productType === "POST" || productType === "LF_POS") && indexType === "CDI");
  const showSelicField = productType === "LFT" || ((productType === "POST" || productType === "LF_POS") && indexType === "SELIC");
  const showIPCAField = productType === "NTN-B" || ((productType === "POST" || productType === "LF_POS") && indexType === "IPCA");
  const showCustomIndexField = (productType === "POST" || productType === "LF_POS") && indexType === "OTHER";
  const showRateField = !["LFT", "CDI"].includes(productType);

  return (
    <div className="w-full max-w-4xl mx-auto space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Brazilian Fixed Income Calculator</CardTitle>
          <CardDescription>
            Calculate returns for Brazilian fixed income products
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {loadingRates && (
            <Alert>
              <AlertDescription>
                {contractDate 
                  ? `Loading historic rates for ${contractDate} from Central Bank of Brazil...`
                  : 'Loading current rates from Central Bank of Brazil...'}
              </AlertDescription>
            </Alert>
          )}

          <div className="flex flex-wrap gap-6 mb-4">
            <div className="flex items-center space-x-2">
              <Checkbox 
                id="exemptIOF" 
                checked={exemptIOF}
                onCheckedChange={(checked) => setExemptIOF(checked === true)}
              />
              <Label htmlFor="exemptIOF" className="cursor-pointer">
                Exempt from IOF
              </Label>
            </div>

            <div className="flex items-center space-x-2">
              <Checkbox 
                id="exemptIR" 
                checked={exemptIR}
                onCheckedChange={(checked) => setExemptIR(checked === true)}
              />
              <Label htmlFor="exemptIR" className="cursor-pointer">
                Exempt from IR (Income Tax)
              </Label>
            </div>
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="productType">Product Type</Label>
            <Select value={productType} onValueChange={(value) => setProductType(value as ProductType)}>
              <SelectTrigger id="productType">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="CDB">CDB - Certificado de Depósito Bancário</SelectItem>
                <SelectItem value="CDI">CDI - Certificado de Depósito Interbancário</SelectItem>
                <SelectItem value="LCI_LCA">LCI/LCA - Letras de Crédito</SelectItem>
                <SelectItem value="LF">LF - Letra Financeira</SelectItem>
                <SelectItem value="LF_POS">LF Pós - Letra Financeira Pós-fixada</SelectItem>
                <SelectItem value="LFT">LFT - Letra Financeira do Tesouro</SelectItem>
                <SelectItem value="LTN">LTN - Letra do Tesouro Nacional</SelectItem>
                <SelectItem value="NTN-B">NTN-B - Nota do Tesouro Nacional B</SelectItem>
                <SelectItem value="NTN-F">NTN-F - Nota do Tesouro Nacional F</SelectItem>
                <SelectItem value="PRE">Título Pré-fixado (Custom)</SelectItem>
                <SelectItem value="POST">Título Pós-fixado (Custom)</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">{getProductDescription(productType)}</p>
          </div>

          {(productType === "POST" || productType === "LF_POS") && (
            <>
              <div className="space-y-2">
                <Label htmlFor="indexType">Index</Label>
                <Select value={indexType} onValueChange={(value) => setIndexType(value as IndexType)}>
                  <SelectTrigger id="indexType">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="CDI">CDI</SelectItem>
                    <SelectItem value="SELIC">Selic</SelectItem>
                    <SelectItem value="IPCA">IPCA</SelectItem>
                    <SelectItem value="OTHER">Other (Custom Rate)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="rateType">Rate Type</Label>
                <Select value={rateType} onValueChange={(value) => setRateType(value as RateType)}>
                  <SelectTrigger id="rateType">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="percentage">% of Index</SelectItem>
                    <SelectItem value="plus">Index + Fixed Rate</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label htmlFor="investmentAmount">Investment Amount (BRL)</Label>
              <Input
                id="investmentAmount"
                type="number"
                value={investmentAmount}
                onChange={(e) => setInvestmentAmount(e.target.value)}
                placeholder="10000"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="dayCount">Day Count Convention</Label>
              <Select value={dayCountConvention} onValueChange={setDayCountConvention}>
                <SelectTrigger id="dayCount">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="business">Business Days (252/year)</SelectItem>
                  <SelectItem value="calendar">Calendar Days (365/year)</SelectItem>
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
                  <SelectItem value="days">Enter Investment Period</SelectItem>
                  <SelectItem value="dates">Enter Contract & Maturity Dates</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {useManualDays ? (
              <>
                <div className="space-y-2">
                  <Label htmlFor="days">Investment Period (days)</Label>
                  <Input
                    id="days"
                    type="number"
                    value={days}
                    onChange={(e) => setDays(e.target.value)}
                    placeholder="360"
                  />
                </div>

                {contractDate && (
                  <div className="space-y-2">
                    <Label>Calculated Maturity Date</Label>
                    <div className="text-lg font-semibold">{maturityDate || 'Enter contract date'}</div>
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="space-y-2">
                  <Label htmlFor="contractDate">Contract Date</Label>
                  <Input
                    id="contractDate"
                    type="date"
                    value={contractDate}
                    onChange={(e) => setContractDate(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="maturityDate">Maturity Date</Label>
                  <Input
                    id="maturityDate"
                    type="date"
                    value={maturityDate}
                    onChange={(e) => setMaturityDate(e.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <Label>Calculated Investment Period</Label>
                  <div className="text-lg font-semibold">{days} days ({dayCountConvention})</div>
                </div>
              </>
            )}

            {!useManualDays && (
              <div className="space-y-2">
                <Label htmlFor="contractDate">Contract Date</Label>
                <Input
                  id="contractDate"
                  type="date"
                  value={contractDate}
                  onChange={(e) => setContractDate(e.target.value)}
                />
              </div>
            )}

            {showCDIField && (
              <div className="space-y-2">
                <Label htmlFor="cdiRate">CDI Rate (% p.a.)</Label>
                <Input
                  id="cdiRate"
                  type="number"
                  step="0.01"
                  value={cdiRate}
                  onChange={(e) => setCdiRate(e.target.value)}
                  placeholder="13.75"
                />
                {apiRates.cdi && (
                  <p className="text-xs text-success">
                    ✓ {contractDate ? `Historic rate (${contractDate})` : 'Current BCB rate'}: {apiRates.cdi}%
                  </p>
                )}
              </div>
            )}

            {showSelicField && (
              <div className="space-y-2">
                <Label htmlFor="selicRate">Selic Rate (% p.a.)</Label>
                <Input
                  id="selicRate"
                  type="number"
                  step="0.01"
                  value={selicRate}
                  onChange={(e) => setSelicRate(e.target.value)}
                  placeholder="13.75"
                />
                {apiRates.selic && (
                  <p className="text-xs text-success">
                    ✓ {contractDate ? `Historic rate (${contractDate})` : 'Current BCB rate'}: {apiRates.selic}%
                  </p>
                )}
              </div>
            )}

            {showIPCAField && (
              <div className="space-y-2">
                <Label htmlFor="ipca">IPCA (% p.a.)</Label>
                <Input
                  id="ipca"
                  type="number"
                  step="0.01"
                  value={ipca}
                  onChange={(e) => setIpca(e.target.value)}
                  placeholder="4.5"
                />
                {apiRates.ipca && (
                  <p className="text-xs text-success">
                    ✓ {contractDate ? `Historic rate (${contractDate})` : 'Current BCB rate'}: {apiRates.ipca}%
                  </p>
                )}
              </div>
            )}

            {showCustomIndexField && (
              <div className="space-y-2">
                <Label htmlFor="customIndex">Custom Index Rate (% p.a.)</Label>
                <Input
                  id="customIndex"
                  type="number"
                  step="0.01"
                  value={customIndex}
                  onChange={(e) => setCustomIndex(e.target.value)}
                  placeholder="10.0"
                />
              </div>
            )}

            {showRateField && productType === "CDB" && (
              <div className="space-y-2">
                <Label htmlFor="rate">% of CDI</Label>
                <Input
                  id="rate"
                  type="number"
                  step="0.01"
                  value={rate}
                  onChange={(e) => setRate(e.target.value)}
                  placeholder="100"
                />
                <p className="text-xs text-muted-foreground">e.g., 100 = 100% of CDI, 120 = 120% of CDI</p>
              </div>
            )}

            {showRateField && productType === "LCI_LCA" && (
              <div className="space-y-2">
                <Label htmlFor="rate">% of CDI</Label>
                <Input
                  id="rate"
                  type="number"
                  step="0.01"
                  value={rate}
                  onChange={(e) => setRate(e.target.value)}
                  placeholder="90"
                />
                <p className="text-xs text-muted-foreground">e.g., 90 = 90% of CDI (tax-exempt)</p>
              </div>
            )}

            {showRateField && productType === "NTN-B" && (
              <div className="space-y-2">
                <Label htmlFor="rate">Real Rate (% p.a.)</Label>
                <Input
                  id="rate"
                  type="number"
                  step="0.01"
                  value={rate}
                  onChange={(e) => setRate(e.target.value)}
                  placeholder="6.0"
                />
              </div>
            )}

            {showRateField && ["LF", "LTN", "NTN-F", "PRE"].includes(productType) && (
              <div className="space-y-2">
                <Label htmlFor="rate">Annual Rate (%)</Label>
                <Input
                  id="rate"
                  type="number"
                  step="0.01"
                  value={rate}
                  onChange={(e) => setRate(e.target.value)}
                  placeholder="12.0"
                />
              </div>
            )}

            {productType === "POST" && (
              <div className="space-y-2">
                <Label htmlFor="rate">
                  {rateType === "percentage" ? "Percentage (%)" : "Additional Rate (% p.a.)"}
                </Label>
                <Input
                  id="rate"
                  type="number"
                  step="0.01"
                  value={rate}
                  onChange={(e) => setRate(e.target.value)}
                  placeholder={rateType === "percentage" ? "100" : "3.0"}
                />
                <p className="text-xs text-muted-foreground">
                  {rateType === "percentage" 
                    ? "e.g., 100 = 100% of index, 120 = 120% of index" 
                    : `e.g., 3 = ${indexType} + 3%`}
                </p>
              </div>
            )}
          </div>

          <div className="border-t pt-6">
            <h3 className="text-lg font-semibold mb-4">Calculation Results (BRL)</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <Card className="bg-secondary">
                <CardContent className="pt-6">
                  <div className="text-sm text-muted-foreground mb-1">Gross Return</div>
                  <div className="text-2xl font-bold">{formatBrazilianCurrency(results.grossReturn)}</div>
                </CardContent>
              </Card>

              <Card className="bg-destructive/10">
                <CardContent className="pt-6">
                  <div className="text-sm text-muted-foreground mb-1">IOF Tax</div>
                  <div className="text-2xl font-bold text-destructive">{formatBrazilianCurrency(results.iofTax)}</div>
                  {exemptIOF && (
                    <div className="text-xs text-success mt-1">Exempt</div>
                  )}
                </CardContent>
              </Card>

              <Card className="bg-destructive/10">
                <CardContent className="pt-6">
                  <div className="text-sm text-muted-foreground mb-1">IR Tax</div>
                  <div className="text-2xl font-bold text-destructive">{formatBrazilianCurrency(results.irTax)}</div>
                  {(exemptIR || productType === "LCI_LCA") && (
                    <div className="text-xs text-success mt-1">Exempt</div>
                  )}
                </CardContent>
              </Card>

              <Card className="bg-destructive/10">
                <CardContent className="pt-6">
                  <div className="text-sm text-muted-foreground mb-1">Total Tax</div>
                  <div className="text-2xl font-bold text-destructive">{formatBrazilianCurrency(results.totalTax)}</div>
                </CardContent>
              </Card>

              <Card className="bg-success/10">
                <CardContent className="pt-6">
                  <div className="text-sm text-muted-foreground mb-1">Net Return (BRL)</div>
                  <div className="text-2xl font-bold text-success">{formatBrazilianCurrency(results.netReturn)}</div>
                </CardContent>
              </Card>

              <Card className="bg-primary/10">
                <CardContent className="pt-6">
                  <div className="text-sm text-muted-foreground mb-1">Final Amount (BRL)</div>
                  <div className="text-2xl font-bold text-primary">{formatBrazilianCurrency(results.finalAmount)}</div>
                </CardContent>
              </Card>

              <Card className="bg-secondary">
                <CardContent className="pt-6">
                  <div className="text-sm text-muted-foreground mb-1">Return %</div>
                  <div className="text-2xl font-bold">{formatPercentage(results.returnPercentage)}</div>
                </CardContent>
              </Card>

              <Card className="bg-secondary">
                <CardContent className="pt-6">
                  <div className="text-sm text-muted-foreground mb-1">Annualized Return</div>
                  <div className="text-2xl font-bold">{formatPercentage(results.annualizedReturn)}</div>
                </CardContent>
              </Card>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
