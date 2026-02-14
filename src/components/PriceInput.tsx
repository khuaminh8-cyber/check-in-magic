import { useState, useEffect } from 'react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface PriceInputProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  placeholder?: string;
  required?: boolean;
}

export function PriceInput({ 
  value, 
  onChange, 
  label = 'Giá thuê/tháng (VNĐ)', 
  placeholder = '3,000,000',
  required = false 
}: PriceInputProps) {
  const [displayValue, setDisplayValue] = useState('');

  useEffect(() => {
    if (value) {
      const numericValue = value.replace(/[^\d]/g, '');
      setDisplayValue(formatNumber(numericValue));
    } else {
      setDisplayValue('');
    }
  }, [value]);

  const formatNumber = (num: string): string => {
    if (!num) return '';
    const number = parseInt(num, 10);
    if (isNaN(number)) return '';
    return new Intl.NumberFormat('vi-VN').format(number);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputValue = e.target.value;
    // Remove all non-digit characters
    const numericValue = inputValue.replace(/[^\d]/g, '');
    
    // Format for display
    setDisplayValue(formatNumber(numericValue));
    
    // Pass raw numeric value to parent
    onChange(numericValue);
  };

  return (
    <div className="space-y-2">
      {label && <Label>{label}{required && ' *'}</Label>}
      <Input
        type="text"
        placeholder={placeholder}
        value={displayValue}
        onChange={handleChange}
        inputMode="numeric"
      />
    </div>
  );
}
