import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatBrazilianNumber(value: number, decimals: number = 2): string {
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatBrazilianCurrency(value: number, currency: string = 'BRL'): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: currency,
    minimumFractionDigits: 2,
  }).format(value);
}

export function calculateBusinessDays(startDate: Date, endDate: Date): number {
  let count = 0;
  const current = new Date(startDate);
  
  while (current <= endDate) {
    const dayOfWeek = current.getDay();
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
      count++;
    }
    current.setDate(current.getDate() + 1);
  }
  
  return count;
}

export function calculateCalendarDays(startDate: Date, endDate: Date): number {
  const diffTime = Math.abs(endDate.getTime() - startDate.getTime());
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

export function addBusinessDays(startDate: Date, days: number): Date {
  const result = new Date(startDate);
  let addedDays = 0;
  
  while (addedDays < days) {
    result.setDate(result.getDate() + 1);
    const dayOfWeek = result.getDay();
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
      addedDays++;
    }
  }
  
  return result;
}

export function addCalendarDays(startDate: Date, days: number): Date {
  const result = new Date(startDate);
  result.setDate(result.getDate() + days);
  return result;
}

export async function fetchPTAXRate(currency: string = 'USD'): Promise<number> {
  try {
    // BCB PTAX API - Different series for each currency
    // USD: 1, EUR: 21619, JPY: 21621
    const seriesMap: { [key: string]: number } = {
      'USD': 1,
      'EUR': 21619,
      'JPY': 21621
    };
    
    const seriesCode = seriesMap[currency] || 1;
    const response = await fetch(`https://api.bcb.gov.br/dados/serie/bcdata.sgs.${seriesCode}/dados/ultimos/1?formato=json`);
    const data = await response.json();
    if (data[0]?.valor) {
      return parseFloat(data[0].valor);
    }
    return 5.80; // Fallback
  } catch (error) {
    console.error('Error fetching PTAX:', error);
    return 5.80; // Fallback
  }
}

export async function fetchHistoricRate(seriesCode: number, date: string): Promise<number> {
  try {
    // Format date as DD/MM/YYYY for BCB API
    const [year, month, day] = date.split('-');
    const formattedDate = `${day}/${month}/${year}`;
    
    const response = await fetch(
      `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${seriesCode}/dados?formato=json&dataInicial=${formattedDate}&dataFinal=${formattedDate}`
    );
    const data = await response.json();
    
    if (data && data.length > 0 && data[0]?.valor) {
      return parseFloat(data[0].valor);
    }
    
    // If no data for specific date, get latest available
    const latestResponse = await fetch(
      `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${seriesCode}/dados/ultimos/1?formato=json`
    );
    const latestData = await latestResponse.json();
    if (latestData[0]?.valor) {
      return parseFloat(latestData[0].valor);
    }
    
    return 0;
  } catch (error) {
    console.error('Error fetching historic rate:', error);
    return 0;
  }
}
