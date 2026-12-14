import { useState, useEffect } from 'react';
import { X, Sparkles, Building2, DollarSign, Clock, Package, Hash } from 'lucide-react';
import { DutyType, ExtraShiftMode, ManualShift } from '@/src/types';
import { computeShiftCore, timeToMin } from '../lib/calculations';

function getLocalYYYYMMDD(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

interface ManualShiftModalProps {
  dutyType: DutyType | null;
  dutyTypes?: DutyType[];
  defaultDate?: string;
  isOpen: boolean;
  onClose: () => void;
  onSave: (shift: Omit<ManualShift, 'userId'>) => void;
}

export default function ManualShiftModal({
  dutyType,
  dutyTypes = [],
  defaultDate,
  isOpen,
  onClose,
  onSave,
}: ManualShiftModalProps) {
  const [selectedDutyTypeId, setSelectedDutyTypeId] = useState<string>('avulso');
  const [independentFromGroup, setIndependentFromGroup] = useState<boolean>(true);
  const [extraMode, setExtraMode] = useState<ExtraShiftMode>('package');
  const [customDutyTypeName, setCustomDutyTypeName] = useState('');
  const [desc, setDesc] = useState('');
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('07:00');
  const [hours, setHours] = useState(12);
  const [quantity, setQuantity] = useState(1);
  const [unitLabel, setUnitLabel] = useState('');
  const [unitValue, setUnitValue] = useState<string>('');
  const [customValue, setCustomValue] = useState<string>('');
  const [incomeType, setIncomeType] = useState<'liquido' | 'bruto'>('liquido');
  const [paymentDate, setPaymentDate] = useState('');
  const [paymentMonthKey, setPaymentMonthKey] = useState('');
  const [budgetMonthKey, setBudgetMonthKey] = useState('');
  const [isReceived, setIsReceived] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [hasEditedValueManually, setHasEditedValueManually] = useState(false);

  // Initialize form when modal opens or dutyType/defaultDate prop changes
  useEffect(() => {
    if (isOpen) {
      const initialDateStr = defaultDate && /^\d{4}-\d{2}-\d{2}$/.test(defaultDate)
        ? defaultDate
        : getLocalYYYYMMDD();
      setDate(initialDateStr);
      setStartTime('07:00');
      setHours(12);
      setQuantity(1);
      setUnitLabel('');
      setUnitValue('');
      setCustomValue('');
      setHasEditedValueManually(false);
      setIsReceived(false);
      setFormError(null);

      if (dutyType && dutyType.id && dutyType.id !== 'avulso') {
        setSelectedDutyTypeId(dutyType.id);
        setIndependentFromGroup(false);
        setExtraMode(
          dutyType.valueMode === 'package'
            ? 'package'
            : dutyType.valueMode === 'tiered'
            ? 'productivity'
            : 'hours'
        );
        setDesc(dutyType.name);
        setCustomDutyTypeName('');
        setIncomeType(dutyType.incomeType || 'liquido');
      } else {
        setSelectedDutyTypeId('avulso');
        setIndependentFromGroup(true);
        setExtraMode('package');
        setDesc('Plantão Extra');
        setCustomDutyTypeName('');
        setIncomeType('liquido');
        setPaymentDate(initialDateStr);
        setPaymentMonthKey(initialDateStr.slice(0, 7));
        setBudgetMonthKey(initialDateStr.slice(0, 7));
      }
    }
  }, [dutyType, defaultDate, isOpen]);

  // Current active duty type if not avulso
  const activeDutyType =
    selectedDutyTypeId !== 'avulso'
      ? dutyTypes.find((d) => d.id === selectedDutyTypeId) || null
      : null;

  const isIndependentExtra =
    selectedDutyTypeId === 'avulso' || !activeDutyType || independentFromGroup;
  const isTieredGroup = !isIndependentExtra && activeDutyType?.valueMode === 'tiered';

  // Update desc and values when switching duty type in dropdown
  const handleDutyTypeChange = (newTypeId: string) => {
    setSelectedDutyTypeId(newTypeId);
    if (newTypeId === 'avulso') {
      setIndependentFromGroup(true);
      if (!desc || desc === activeDutyType?.name) {
        setDesc('Plantão Extra');
      }
      setIncomeType('liquido');
      if (date) {
        setPaymentDate(date);
        setPaymentMonthKey(date.slice(0, 7));
        setBudgetMonthKey(date.slice(0, 7));
      }
    } else {
      const selected = dutyTypes.find((d) => d.id === newTypeId);
      setIndependentFromGroup(false);
      if (selected) {
        setDesc(selected.name);
        setIncomeType(selected.incomeType || 'liquido');
        setCustomValue('');
        setHasEditedValueManually(false);
      }
    }
  };

  // Auto-calculate payment date and budget month ONLY for non-independent pre-registered duty types
  useEffect(() => {
    if (!isOpen) return;

    if (!isIndependentExtra && activeDutyType && date) {
      try {
        const startMin = timeToMin(startTime || '07:00');
        const core = computeShiftCore(activeDutyType, date, date, startMin, hours || 12, quantity || 1);
        if (core) {
          setPaymentMonthKey(core.paymentMonthKey);
          setBudgetMonthKey(core.budgetMonthKey);
          const y = core.paymentDate.getFullYear();
          const m = String(core.paymentDate.getMonth() + 1).padStart(2, '0');
          const d = String(core.paymentDate.getDate()).padStart(2, '0');
          setPaymentDate(`${y}-${m}-${d}`);
          if (!hasEditedValueManually) {
            setCustomValue(core.value.toString());
          }
        }
      } catch (err) {
        console.error('Error calculating shift core in modal:', err);
      }
    } else if (isIndependentExtra && date) {
      if (!paymentDate) {
        setPaymentDate(date);
      }
      if (!paymentMonthKey) {
        setPaymentMonthKey(date.slice(0, 7));
      }
      if (!budgetMonthKey) {
        setBudgetMonthKey(date.slice(0, 7));
      }
    }
  }, [date, startTime, activeDutyType, hours, quantity, isIndependentExtra, isOpen, hasEditedValueManually]);

  if (!isOpen) return null;

  const parseDecimal = (raw: string | number): number => {
    if (typeof raw === 'number') return raw;
    return parseFloat(raw.toString().replace(',', '.'));
  };

  const handleExtraModeChange = (mode: ExtraShiftMode) => {
    setExtraMode(mode);
    setUnitValue('');
    if (mode === 'package') {
      setHours(0);
    } else if (mode === 'hours' && (!hours || hours <= 0)) {
      setHours(12);
    } else if (mode === 'productivity' && (!quantity || quantity <= 0)) {
      setQuantity(1);
    }
  };

  const handleUnitValueChange = (rawUnitVal: string) => {
    setUnitValue(rawUnitVal);
    const parsedUnit = parseDecimal(rawUnitVal);
    if (!isNaN(parsedUnit) && parsedUnit >= 0) {
      const factor = extraMode === 'productivity' ? Number(quantity) || 0 : Number(hours) || 0;
      const total = Math.round(parsedUnit * factor * 100) / 100;
      setCustomValue(total.toString());
      setHasEditedValueManually(true);
    }
  };

  const handleQuantityChange = (newQty: number) => {
    setQuantity(newQty);
    const parsedUnit = parseDecimal(unitValue);
    if (unitValue !== '' && !isNaN(parsedUnit) && parsedUnit >= 0) {
      const total = Math.round(parsedUnit * (newQty || 0) * 100) / 100;
      setCustomValue(total.toString());
      setHasEditedValueManually(true);
    }
  };

  const handleHoursChange = (newHours: number) => {
    setHours(newHours);
    if (isIndependentExtra) {
      const parsedUnit = parseDecimal(unitValue);
      if (unitValue !== '' && !isNaN(parsedUnit) && parsedUnit >= 0) {
        const total = Math.round(parsedUnit * (newHours || 0) * 100) / 100;
        setCustomValue(total.toString());
        setHasEditedValueManually(true);
      }
    }
  };

  const handleSave = () => {
    setFormError(null);
    if (!date) {
      setFormError('Informe a data do plantão.');
      return;
    }
    if (!desc.trim()) {
      setFormError('Preencha a descrição ou título do plantão.');
      return;
    }

    const uniqueShiftId = `ms-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    if (isIndependentExtra) {
      const parsedVal = parseDecimal(customValue);
      if (isNaN(parsedVal) || parsedVal < 0) {
        setFormError('Informe um valor válido em reais (R$) para o plantão extra.');
        return;
      }

      if (extraMode === 'productivity' && (!quantity || quantity <= 0)) {
        setFormError('Informe uma quantidade de produtividade maior que zero.');
        return;
      }

      if (extraMode === 'hours' && (!hours || hours <= 0)) {
        setFormError('Informe a duração em horas do plantão.');
        return;
      }

      const pDate = paymentDate || date;
      const pMonth = paymentMonthKey || (pDate ? pDate.slice(0, 7) : date.slice(0, 7));
      const bMonth = budgetMonthKey || pMonth;
      const parsedUnit = unitValue !== '' ? parseDecimal(unitValue) : null;
      const locationLabel =
        customDutyTypeName.trim() ||
        (activeDutyType ? activeDutyType.name : undefined);

      onSave({
        id: uniqueShiftId,
        dutyTypeId: 'avulso',
        isExtra: true,
        extraMode,
        customDutyTypeName: locationLabel,
        desc: desc.trim() || locationLabel || 'Plantão Extra',
        date,
        startTime: '',
        hours: extraMode === 'hours' ? Number(hours) : 0,
        quantity: extraMode === 'productivity' ? Number(quantity) : null,
        unitLabel: extraMode === 'productivity' && unitLabel.trim() ? unitLabel.trim() : undefined,
        unitValue: parsedUnit !== null && !isNaN(parsedUnit) ? parsedUnit : null,
        valueOverride: parsedVal,
        incomeType: incomeType || 'liquido',
        received: isReceived,
        paymentDate: pDate,
        paymentMonthKey: pMonth,
        budgetMonthKey: bMonth,
      });
    } else if (activeDutyType) {
      const parsedValOverride =
        hasEditedValueManually && customValue !== '' ? parseDecimal(customValue) : null;
      if (
        hasEditedValueManually &&
        customValue !== '' &&
        (parsedValOverride === null || isNaN(parsedValOverride) || parsedValOverride < 0)
      ) {
        setFormError('Informe um valor válido em reais (R$) para o plantão.');
        return;
      }

      if (isTieredGroup) {
        if (quantity <= 0) {
          setFormError('Informe uma quantidade válida.');
          return;
        }
        onSave({
          id: uniqueShiftId,
          dutyTypeId: activeDutyType.id,
          date,
          desc: desc.trim(),
          startTime: '00:00',
          hours: 0,
          quantity,
          valueOverride: parsedValOverride,
          incomeType: activeDutyType.incomeType,
          received: isReceived,
          paymentDate: paymentDate || undefined,
          paymentMonthKey: paymentMonthKey || undefined,
          budgetMonthKey: budgetMonthKey || undefined,
        });
      } else {
        if (hours <= 0) {
          setFormError('Informe uma duração válida em horas.');
          return;
        }
        onSave({
          id: uniqueShiftId,
          dutyTypeId: activeDutyType.id,
          date,
          desc: desc.trim(),
          startTime: startTime || '07:00',
          hours,
          quantity: null,
          valueOverride: parsedValOverride,
          incomeType: activeDutyType.incomeType,
          received: isReceived,
          paymentDate: paymentDate || undefined,
          paymentMonthKey: paymentMonthKey || undefined,
          budgetMonthKey: budgetMonthKey || undefined,
        });
      }
    }

    onClose();
  };

  return (
    <div
      className="fixed inset-0 bg-slate-900/55 backdrop-blur-xs flex items-end sm:items-center justify-center z-50 p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-t-3xl sm:rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden max-h-[92vh] sm:max-h-[90vh] flex flex-col border-t sm:border border-slate-200/80">
        {/* Mobile Drag Handle */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 bg-gray-50/70">
          <span className="w-10 h-1 rounded-full bg-slate-300" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-100 bg-gray-50/70">
          <div className="flex items-center gap-2.5">
            <div className={`p-2 rounded-xl ${isIndependentExtra ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-[#3d7a68]'}`}>
              {isIndependentExtra ? <Sparkles className="w-4 h-4" /> : <Building2 className="w-4 h-4" />}
            </div>
            <div>
              <h3 className="font-display text-sm font-extrabold text-gray-900">
                {isIndependentExtra ? 'Novo Plantão Extra' : `Novo Plantão — ${activeDutyType?.name}`}
              </h3>
              <p className="text-[11px] text-gray-500">
                {isIndependentExtra
                  ? 'Independente das regras de horários e valores'
                  : 'Lançamento associado à tabela deste hospital'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 hover:bg-gray-200/60 rounded-lg text-gray-400 hover:text-gray-600 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {/* Duty Type Selector */}
          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-bold text-gray-500 uppercase flex items-center justify-between">
              <span>Vínculo / Grupo do Plantão</span>
              {isIndependentExtra ? (
                <span className="text-[10px] text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full font-bold">
                  Independente (não altera outros valores)
                </span>
              ) : (
                <span className="text-[10px] text-[#3d7a68] bg-[#e7f1ee] px-2 py-0.5 rounded-full font-bold">
                  Grupo Pré-Cadastrado
                </span>
              )}
            </label>
            <select
              value={selectedDutyTypeId}
              onChange={(e) => handleDutyTypeChange(e.target.value)}
              className="px-3 py-2 border border-gray-200 rounded-xl text-xs text-gray-800 focus:outline-[#3d7a68] font-bold bg-white"
            >
              <option value="avulso">✨ Plantão Extra (Independente das regras e valores)</option>
              {dutyTypes.length > 0 && (
                <optgroup label="Seus Grupos de Plantão Cadastrados">
                  {dutyTypes.map((dt) => (
                    <option key={dt.id} value={dt.id}>
                      🏥 {dt.name}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>

            {activeDutyType && (
              <label className="flex items-center gap-2 mt-1.5 px-3 py-2 rounded-xl border border-amber-200/80 bg-amber-50/50 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={independentFromGroup}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setIndependentFromGroup(checked);
                    if (checked) {
                      setCustomDutyTypeName(activeDutyType.name);
                      setCustomValue('');
                      setHasEditedValueManually(false);
                    }
                  }}
                  className="w-3.5 h-3.5 text-amber-600 border-gray-300 rounded focus:ring-amber-500 cursor-pointer"
                />
                <span className="text-[11px] font-semibold text-amber-900">
                  Lançar como Plantão Extra independente (ignora regras de horário e não altera valores deste local)
                </span>
              </label>
            )}
          </div>

          {/* Local / Hospital (Opcional para Extra) */}
          {isIndependentExtra && (
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-bold text-gray-400 uppercase">
                Hospital / Local (Opcional — apenas identificação)
              </label>
              <input
                type="text"
                value={customDutyTypeName}
                onChange={(e) => setCustomDutyTypeName(e.target.value)}
                placeholder="Ex: Hospital São Luiz, UPA Zona Sul, Clínica..."
                className="px-3 py-2 border border-gray-200 rounded-xl text-xs text-gray-800 focus:outline-[#3d7a68] font-medium"
              />
              {dutyTypes.length > 0 && selectedDutyTypeId === 'avulso' && (
                <div className="flex flex-wrap gap-1 mt-1">
                  {dutyTypes.map((dt) => (
                    <button
                      key={dt.id}
                      type="button"
                      onClick={() => {
                        setCustomDutyTypeName(dt.name);
                        setIncomeType(dt.incomeType || 'liquido');
                      }}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-semibold transition cursor-pointer border ${
                        customDutyTypeName === dt.name
                          ? 'bg-amber-100 text-amber-900 border-amber-300'
                          : 'bg-gray-50 text-gray-500 border-gray-100 hover:bg-gray-100 hover:text-gray-800'
                      }`}
                    >
                      {dt.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Descrição / Título */}
          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-bold text-gray-400 uppercase">
              Título / Descrição do Plantão
            </label>
            <input
              type="text"
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder={isIndependentExtra ? 'Ex: Cobertura extra, Bônus produtividade, Pacote...' : 'Ex: Plantão 12h Diurno'}
              className="px-3 py-2 border border-gray-200 rounded-xl text-xs text-gray-800 focus:outline-[#3d7a68] font-medium"
            />
          </div>

          {/* Data do Plantão */}
          <div className="flex flex-col gap-1">
            <label className="text-[10px] font-bold text-gray-400 uppercase">Data Realizada</label>
            <input
              type="date"
              value={date}
              onChange={(e) => {
                const newD = e.target.value;
                setDate(newD);
                if (isIndependentExtra) {
                  setPaymentDate(newD);
                  setPaymentMonthKey(newD.slice(0, 7));
                  setBudgetMonthKey(newD.slice(0, 7));
                }
              }}
              className="px-3 py-2 border border-gray-200 rounded-xl text-xs text-gray-800 focus:outline-[#3d7a68] font-medium"
            />
          </div>

          {/* MODO DE INPUT PARA PLANTÃO EXTRA (Pacote / Produtividade / Horas) */}
          {isIndependentExtra ? (
            <div className="space-y-3 p-3.5 rounded-2xl border border-amber-200/70 bg-amber-50/30">
              <div className="flex flex-col gap-1.5">
                <label className="text-[10px] font-bold text-amber-900 uppercase">
                  Formato do Plantão Extra
                </label>
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-white rounded-xl border border-amber-200/70">
                  <button
                    type="button"
                    onClick={() => handleExtraModeChange('package')}
                    className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                      extraMode === 'package'
                        ? 'bg-[#3d7a68] text-white shadow-xs'
                        : 'text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    <Package className="w-3.5 h-3.5" />
                    <span>Pacote</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExtraModeChange('productivity')}
                    className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                      extraMode === 'productivity'
                        ? 'bg-[#3d7a68] text-white shadow-xs'
                        : 'text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    <Hash className="w-3.5 h-3.5" />
                    <span>Produtividade</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExtraModeChange('hours')}
                    className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                      extraMode === 'hours'
                        ? 'bg-[#3d7a68] text-white shadow-xs'
                        : 'text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>Horas</span>
                  </button>
                </div>
              </div>

              {extraMode === 'package' && (
                <p className="text-[11px] text-amber-800 leading-relaxed">
                  Valor fechado por pacote — independente de horário de início, dia da semana ou carga horária.
                </p>
              )}

              {extraMode === 'productivity' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold text-gray-500 uppercase">Quantidade</label>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={quantity}
                      onChange={(e) => handleQuantityChange(Number(e.target.value))}
                      className="px-3 py-2 border border-gray-200 rounded-xl text-xs text-gray-800 bg-white focus:outline-[#3d7a68] font-bold"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold text-gray-500 uppercase">Unidade (Opcional)</label>
                    <input
                      type="text"
                      value={unitLabel}
                      onChange={(e) => setUnitLabel(e.target.value)}
                      placeholder="Ex: laudos, questões"
                      className="px-3 py-2 border border-gray-200 rounded-xl text-xs text-gray-800 bg-white focus:outline-[#3d7a68] font-medium"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold text-gray-500 uppercase">Valor / un (Opcional)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={unitValue}
                      onChange={(e) => handleUnitValueChange(e.target.value)}
                      placeholder="Ex: 90.00"
                      className="px-3 py-2 border border-gray-200 rounded-xl text-xs text-gray-800 bg-white focus:outline-[#3d7a68] font-semibold tabular-nums"
                    />
                  </div>
                </div>
              )}

              {extraMode === 'hours' && (
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold text-gray-500 uppercase">Horas de Plantão</label>
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      value={hours}
                      onChange={(e) => handleHoursChange(Number(e.target.value))}
                      className="px-3 py-2 border border-gray-200 rounded-xl text-xs text-gray-800 bg-white focus:outline-[#3d7a68] font-bold"
                      placeholder="12"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label className="text-[10px] font-bold text-gray-500 uppercase">Valor / hora (Opcional)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={unitValue}
                      onChange={(e) => handleUnitValueChange(e.target.value)}
                      placeholder="Ex: 150.00"
                      className="px-3 py-2 border border-gray-200 rounded-xl text-xs text-gray-800 bg-white focus:outline-[#3d7a68] font-semibold tabular-nums"
                    />
                  </div>
                </div>
              )}
            </div>
          ) : !isTieredGroup ? (
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase flex items-center gap-1">
                  <Clock className="w-3 h-3 text-gray-400" />
                  Horário de Início
                </label>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="px-3 py-2 border border-gray-200 rounded-xl text-xs text-gray-800 focus:outline-[#3d7a68] font-medium"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[10px] font-bold text-gray-400 uppercase">Duração (horas)</label>
                <input
                  type="number"
                  step="0.5"
                  value={hours}
                  onChange={(e) => handleHoursChange(Number(e.target.value))}
                  className="px-3 py-2 border border-gray-200 rounded-xl text-xs text-gray-800 focus:outline-[#3d7a68] font-medium"
                  placeholder="12"
                />
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-bold text-gray-400 uppercase">
                Quantidade ({activeDutyType?.unitLabel || 'unidade'}(s))
              </label>
              <input
                type="number"
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
                className="px-3 py-2 border border-gray-200 rounded-xl text-xs text-gray-800 focus:outline-[#3d7a68] font-medium"
                min="1"
              />
            </div>
          )}

          {/* Valor do Plantão */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-bold text-gray-400 uppercase flex items-center gap-1">
                <DollarSign className="w-3 h-3 text-[#3d7a68]" />
                {isIndependentExtra && extraMode === 'package'
                  ? 'Valor do Pacote (R$)'
                  : 'Valor Total do Plantão (R$)'}
              </label>
              <input
                type="number"
                step="0.01"
                value={customValue}
                onChange={(e) => {
                  setCustomValue(e.target.value);
                  setHasEditedValueManually(true);
                }}
                placeholder={isIndependentExtra ? 'Ex: 1500.00' : 'Valor calculado automaticamente'}
                className="px-3 py-2 border border-gray-200 rounded-xl text-xs text-gray-900 focus:outline-[#3d7a68] font-display font-bold tabular-nums"
              />
            </div>

            {/* Tipo de Renda (Bruto vs Líquido) */}
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-bold text-gray-400 uppercase">Tipo de Rendimento</label>
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-gray-100 rounded-xl border border-gray-200/60">
                <button
                  type="button"
                  onClick={() => setIncomeType('liquido')}
                  className={`py-1 text-center rounded-lg text-xs font-bold transition cursor-pointer ${
                    incomeType === 'liquido'
                      ? 'bg-white text-[#3d7a68] shadow-2xs'
                      : 'text-gray-500 hover:text-gray-800'
                  }`}
                >
                  Líquido
                </button>
                <button
                  type="button"
                  onClick={() => setIncomeType('bruto')}
                  className={`py-1 text-center rounded-lg text-xs font-bold transition cursor-pointer ${
                    incomeType === 'bruto'
                      ? 'bg-white text-amber-700 shadow-2xs'
                      : 'text-gray-500 hover:text-gray-800'
                  }`}
                >
                  Bruto (PJ/RPA)
                </button>
              </div>
            </div>
          </div>

          {/* Ciclo Financeiro: Data de Pagamento e Mês no Orçamento */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-bold text-gray-400 uppercase">
                Data Pagamento (Depósito)
              </label>
              <input
                type="date"
                value={paymentDate}
                onChange={(e) => {
                  const val = e.target.value;
                  setPaymentDate(val);
                  if (val && !budgetMonthKey) {
                    setBudgetMonthKey(val.slice(0, 7));
                  }
                }}
                className="px-3 py-2 border border-gray-200 rounded-xl text-xs text-gray-800 focus:outline-[#3d7a68] font-medium"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-[10px] font-bold text-emerald-700 uppercase">
                Mês no Orçamento (Atribuição)
              </label>
              <input
                type="month"
                value={budgetMonthKey}
                onChange={(e) => setBudgetMonthKey(e.target.value)}
                className="px-3 py-2 border border-emerald-300 rounded-xl text-xs text-emerald-950 font-bold bg-emerald-50/40 focus:outline-[#3d7a68]"
              />
            </div>
          </div>

          {/* Checkbox: Recebido */}
          <label className="flex items-center gap-2.5 p-3 rounded-xl border border-gray-100 bg-gray-50/60 hover:bg-gray-50 transition cursor-pointer select-none">
            <input
              type="checkbox"
              checked={isReceived}
              onChange={(e) => setIsReceived(e.target.checked)}
              className="w-4 h-4 text-[#3d7a68] border-gray-300 rounded focus:ring-[#3d7a68] cursor-pointer"
            />
            <div className="flex-1">
              <span className="text-xs font-bold text-gray-800 block">Marcar como já recebido / pago</span>
              <span className="text-[10px] text-gray-400 block">
                Se marcado, constará como quitado no saldo recebido do mês.
              </span>
            </div>
          </label>
          {/* Inline validation error */}
          {formError && (
            <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
              {formError}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-5 pt-3 pb-[calc(0.9rem+env(safe-area-inset-bottom))] sm:py-3 border-t border-gray-100 bg-gray-50">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 text-xs font-bold text-gray-500 hover:text-gray-700 bg-white border border-gray-200 rounded-xl active:scale-95 transition cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold text-white bg-[#3d7a68] hover:bg-[#346959] rounded-xl active:scale-95 transition cursor-pointer shadow-xs"
          >
            Salvar Plantão
          </button>
        </div>
      </div>
    </div>
  );
}
