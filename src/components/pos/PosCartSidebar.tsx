import React, { useState } from 'react';
import {
  Trash2,
  Plus,
  Minus,
  User,
  Receipt,
  CreditCard,
  Pause,
  Play,
  Percent,
  Sliders,
  DollarSign
} from 'lucide-react';
import { useCartStore } from '../../stores/useCartStore';
import { formatLKR } from '../../utils/currency';
import { formatDate } from '../../utils/date';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';
import { ENV } from '../../config/env';

interface PosCartSidebarProps {
  onOpenPayment: () => void;
  onOpenCustomerSelect: () => void;
}

export const PosCartSidebar: React.FC<PosCartSidebarProps> = ({
  onOpenPayment,
  onOpenCustomerSelect
}) => {
  const {
    items,
    customerName,
    updateQuantity,
    updateDiscount,
    updateItemUnit,
    removeItem,
    clearCart,
    heldCarts,
    holdCurrentCart,
    recallCart,
    getSubtotal,
    getTaxAmount,
    getGrandTotal,
    getTotalItemsCount,
    invoiceDiscountAmount,
    setInvoiceDiscount,
    taxRatePercentage,
    setTaxRatePercentage
  } = useCartStore();

  const [isRecallModalOpen, setIsRecallModalOpen] = useState(false);
  const [editingDiscountItemId, setEditingDiscountItemId] = useState<string | null>(null);
  const [itemDiscountInput, setItemDiscountInput] = useState<string>('0');
  const [isInvoiceDiscountModalOpen, setIsInvoiceDiscountModalOpen] = useState(false);
  const [discountType, setDiscountType] = useState<'FIXED' | 'PERCENT'>('FIXED');
  const [discountVal, setDiscountVal] = useState('');

  const subtotal = getSubtotal();
  const taxAmount = getTaxAmount();
  const grandTotal = getGrandTotal();
  const totalUnits = getTotalItemsCount();

  const handleOpenItemDiscount = (item: any) => {
    setEditingDiscountItemId(item.cartItemId);
    setItemDiscountInput((item.discountPercentage || 0).toString());
  };

  const handleSaveItemDiscount = () => {
    if (editingDiscountItemId) {
      updateDiscount(editingDiscountItemId, parseFloat(itemDiscountInput) || 0);
      setEditingDiscountItemId(null);
    }
  };

  const handleApplyInvoiceDiscount = () => {
    const val = parseFloat(discountVal) || 0;
    if (discountType === 'FIXED') {
      setInvoiceDiscount(Math.min(subtotal, val));
    } else {
      const computed = (subtotal * val) / 100;
      setInvoiceDiscount(Math.min(subtotal, computed));
    }
    setIsInvoiceDiscountModalOpen(false);
    setDiscountVal('');
  };

  return (
    <>
      <div className="w-[430px] flex flex-col h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800">
        {/* Customer Header Bar */}
        <div className="p-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/30">
          <button
            onClick={onOpenCustomerSelect}
            className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-emerald-600 transition-colors"
          >
            <div className="w-7 h-7 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center">
              <User className="w-4 h-4" />
            </div>
            <span>{customerName} (F3)</span>
          </button>
          <div className="flex items-center gap-2">
            {heldCarts.length > 0 && (
              <button
                onClick={() => setIsRecallModalOpen(true)}
                className="px-2 py-1 bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 rounded-lg text-xs font-bold hover:bg-amber-500/20 transition-all flex items-center gap-1"
                title="Recall parked cart"
              >
                <Play className="w-3 h-3 fill-current" />
                <span>Held ({heldCarts.length})</span>
              </button>
            )}
            {items.length > 0 && (
              <>
                <button
                  onClick={holdCurrentCart}
                  className="p-1.5 text-slate-400 hover:text-amber-600 transition-colors rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                  title="Hold / Suspend Current Bill (F4)"
                >
                  <Pause className="w-4 h-4" />
                </button>
                <button
                  onClick={clearCart}
                  className="text-xs text-rose-500 hover:text-rose-700 font-medium transition-colors"
                >
                  Clear
                </button>
              </>
            )}
          </div>
        </div>

        {/* Cart Items List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-slate-400 gap-2">
              <Receipt className="w-10 h-10 opacity-30" />
              <p className="text-sm font-medium">Cart is empty</p>
              <p className="text-xs text-slate-400 text-center">
                Scan a medicine barcode or select an item from catalog to begin sale
              </p>
            </div>
          ) : (
            items.map((item) => {
              const packagingUnits = item.availableUnits || [];

              return (
                <div
                  key={item.cartItemId}
                  className={`p-3 rounded-xl border transition-all flex flex-col gap-2 ${
                    item.prescriptionRequired
                      ? 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-300 dark:border-amber-800'
                      : 'bg-slate-50 dark:bg-slate-800/60 border-slate-100 dark:border-slate-800/80'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <h5 className="font-semibold text-xs text-slate-900 dark:text-white leading-snug">
                          {item.brandName}
                        </h5>
                        {item.prescriptionRequired && (
                          <span className="text-[9px] font-bold px-1.5 py-0.2 bg-amber-500 text-white rounded">
                            Rx Required
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-400">
                        Batch:{' '}
                        <span className="font-mono text-slate-600 dark:text-slate-300 font-bold">
                          {item.batchNumber}
                        </span>{' '}
                        • Exp: {formatDate(item.expiryDate)}
                      </p>
                    </div>
                    <button
                      onClick={() => removeItem(item.cartItemId)}
                      className="text-slate-400 hover:text-rose-500 transition-colors p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Multi-Unit Selection Pill */}
                  {packagingUnits.length > 0 && (
                    <div className="flex items-center gap-1.5 text-[10px] pt-0.5">
                      <span className="text-slate-400">Unit:</span>
                      <div className="flex flex-wrap gap-1">
                        {!packagingUnits.some((u) => Number(u.baseUnitFactor) === 1 && !u.id) && (
                          <button
                            type="button"
                            onClick={() =>
                              updateItemUnit(
                                item.cartItemId,
                                !item.unitId && (item.baseUnitFactor || 1) === 1 ? item.unitName : 'Base Unit',
                                1,
                                undefined
                              )
                            }
                            className={`px-2 py-0.5 rounded font-semibold transition-all ${
                              !item.unitId && (item.baseUnitFactor || 1) === 1
                                ? 'bg-emerald-600 text-white shadow-xs'
                                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            Base Unit (x1)
                          </button>
                        )}
                        {packagingUnits.map((u) => (
                          <button
                            key={u.id}
                            type="button"
                            onClick={() =>
                              updateItemUnit(item.cartItemId, u.unitName, Number(u.baseUnitFactor), u.id)
                            }
                            className={`px-2 py-0.5 rounded font-semibold transition-all ${
                              item.unitName === u.unitName
                                ? 'bg-emerald-600 text-white shadow-xs'
                                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            {u.unitName} (x{Number(u.baseUnitFactor)})
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Quantity Stepper, Item Discount & Price Calculation */}
                  <div className="flex items-center justify-between pt-1">
                    <div className="flex items-center gap-2">
                      <div className="flex items-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg p-0.5">
                        <button
                          onClick={() => updateQuantity(item.cartItemId, item.quantity - 1)}
                          className="w-6 h-6 flex items-center justify-center text-slate-500 hover:text-slate-800 dark:hover:text-white rounded"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <input
                          type="number"
                          min="1"
                          value={item.quantity}
                          onChange={(e) => updateQuantity(item.cartItemId, Math.max(1, parseInt(e.target.value) || 1))}
                          className="w-9 text-center text-xs font-bold font-mono bg-transparent focus:outline-none"
                        />
                        <button
                          onClick={() => updateQuantity(item.cartItemId, item.quantity + 1)}
                          className="w-6 h-6 flex items-center justify-center text-slate-500 hover:text-slate-800 dark:hover:text-white rounded"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      {/* Item-level discount shortcut */}
                      {editingDiscountItemId === item.cartItemId ? (
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            value={itemDiscountInput}
                            onChange={(e) => setItemDiscountInput(e.target.value)}
                            className="w-12 px-1 py-0.5 text-xs font-mono border rounded bg-white dark:bg-slate-900 text-center"
                            autoFocus
                          />
                          <span className="text-[10px] text-slate-400">%</span>
                          <button
                            type="button"
                            onClick={handleSaveItemDiscount}
                            className="px-1.5 py-0.5 bg-emerald-600 text-white rounded text-[10px] font-bold"
                          >
                            OK
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleOpenItemDiscount(item)}
                          className={`px-1.5 py-0.5 rounded text-[10px] font-medium border flex items-center gap-0.5 ${
                            (item.discountPercentage || 0) > 0
                              ? 'bg-rose-50 dark:bg-rose-950/30 text-rose-600 border-rose-300'
                              : 'text-slate-400 border-slate-200 dark:border-slate-700 hover:text-slate-600'
                          }`}
                          title="Item Discount %"
                        >
                          <Percent className="w-2.5 h-2.5" />
                          <span>{item.discountPercentage || 0}%</span>
                        </button>
                      )}
                    </div>

                    <div className="text-right">
                      <p className="text-xs font-bold text-slate-900 dark:text-white font-mono">
                        {formatLKR(item.lineTotal)}
                      </p>
                      <p className="text-[10px] text-slate-400 font-mono">
                        @{formatLKR(item.unitPrice)} / {item.unitName}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Cart Summary & Tender Footer */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 space-y-3">
          {/* Quick Invoice Discount & Tax Configuration Row */}
          <div className="flex items-center justify-between text-xs gap-2 pt-1">
            <button
              type="button"
              onClick={() => setIsInvoiceDiscountModalOpen(true)}
              className="text-[11px] font-semibold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 flex items-center gap-1"
            >
              <span>+ Invoice Discount</span>
              {invoiceDiscountAmount > 0 && <span className="font-mono">({formatLKR(invoiceDiscountAmount)})</span>}
            </button>

            {/* Tax Rate Configuration Dropdown */}
            <div className="flex items-center gap-1">
              <span className="text-[11px] text-slate-400">Tax/SSCL:</span>
              <select
                value={taxRatePercentage}
                onChange={(e) => setTaxRatePercentage(parseFloat(e.target.value) || 0)}
                className="px-2 py-0.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-[11px] font-semibold"
              >
                {ENV.TAX_RATES.map((rate) => (
                  <option key={rate} value={rate}>
                    {rate === 0 ? '0% (Exempt)' : `${rate}% Tax`}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5 text-xs border-t border-slate-200 dark:border-slate-800 pt-2">
            <div className="flex justify-between text-slate-500 font-mono">
              <span>Subtotal ({totalUnits} units)</span>
              <span>{formatLKR(subtotal)}</span>
            </div>

            {invoiceDiscountAmount > 0 && (
              <div className="flex justify-between text-rose-500 font-medium font-mono">
                <span>Invoice Discount</span>
                <span>-{formatLKR(invoiceDiscountAmount)}</span>
              </div>
            )}

            {taxAmount > 0 ? (
              <div className="flex justify-between text-amber-600 font-medium font-mono">
                <span>Tax / SSCL ({taxRatePercentage}%)</span>
                <span>+{formatLKR(taxAmount)}</span>
              </div>
            ) : (
              <div className="flex justify-between text-slate-400 text-[11px] font-mono">
                <span>Tax / SSCL (Exempt)</span>
                <span>{formatLKR(0)}</span>
              </div>
            )}

            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex justify-between items-baseline">
              <span className="font-bold text-sm text-slate-800 dark:text-slate-200">GRAND TOTAL</span>
              <span className="font-extrabold text-2xl text-emerald-600 dark:text-emerald-400 font-mono">
                {formatLKR(grandTotal)}
              </span>
            </div>
          </div>

          <Button
            onClick={onOpenPayment}
            disabled={items.length === 0}
            className="w-full py-3.5 text-base font-bold shadow-xl shadow-emerald-600/20 gap-2"
          >
            <CreditCard className="w-5 h-5" />
            <span>Tender & Pay (F8)</span>
          </Button>
        </div>
      </div>

      {/* Held Carts Recall Modal */}
      <Modal
        isOpen={isRecallModalOpen}
        onClose={() => setIsRecallModalOpen(false)}
        title="Recall Suspended / Parked Bills"
        maxWidth="sm"
      >
        <div className="space-y-3">
          <p className="text-xs text-slate-500">
            Select a suspended cart to resume counter dispensing:
          </p>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-60 overflow-y-auto">
            {heldCarts.map((h) => {
              const totalItems = h.items.reduce((sum, i) => sum + i.quantity, 0);
              const itemsSub = h.items.reduce((sum, i) => sum + i.lineTotal, 0);
              const estTotal = Math.max(0, itemsSub - Number(h.invoiceDiscountAmount || 0)) + Number(h.taxAmount || 0);

              return (
                <div
                  key={h.id}
                  className="py-3 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40 px-2 rounded-xl transition-colors"
                >
                  <div>
                    <h5 className="font-bold text-xs text-slate-900 dark:text-white">
                      {h.customerName}
                    </h5>
                    <p className="text-[11px] text-slate-400 font-mono">
                      {totalItems} items • {formatLKR(estTotal)}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => {
                      recallCart(h.id);
                      setIsRecallModalOpen(false);
                    }}
                    className="gap-1 text-xs"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>Resume</span>
                  </Button>
                </div>
              );
            })}
          </div>
        </div>
      </Modal>

      {/* Invoice Discount Modal */}
      <Modal
        isOpen={isInvoiceDiscountModalOpen}
        onClose={() => setIsInvoiceDiscountModalOpen(false)}
        title="Apply Invoice Discount"
        maxWidth="sm"
      >
        <div className="space-y-3 text-xs">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setDiscountType('FIXED')}
              className={`flex-1 py-1.5 rounded-lg font-bold border transition-all ${
                discountType === 'FIXED'
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
              }`}
            >
              Fixed LKR
            </button>
            <button
              type="button"
              onClick={() => setDiscountType('PERCENT')}
              className={`flex-1 py-1.5 rounded-lg font-bold border transition-all ${
                discountType === 'PERCENT'
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
              }`}
            >
              Percentage (%)
            </button>
          </div>

          <input
            type="number"
            step="any"
            placeholder={discountType === 'FIXED' ? 'Amount in LKR' : 'Percentage (e.g. 5, 10)'}
            value={discountVal}
            onChange={(e) => setDiscountVal(e.target.value)}
            className="w-full px-3 py-2 text-sm font-bold font-mono border rounded-xl bg-white dark:bg-slate-900 text-center"
            autoFocus
          />

          <div className="flex gap-2 pt-2">
            <Button
              variant="secondary"
              onClick={() => {
                setInvoiceDiscount(0);
                setIsInvoiceDiscountModalOpen(false);
              }}
              className="flex-1"
            >
              Reset
            </Button>
            <Button onClick={handleApplyInvoiceDiscount} className="flex-1">
              Apply
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
};
