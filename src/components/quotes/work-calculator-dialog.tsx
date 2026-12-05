"use client";

import * as React from "react";
import { Calculator, Grid, Ruler } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface WorkCalculatorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  itemDescription?: string;
  onApply: (result: { quantity: number; unit: "m²" | "pç" }) => void;
}

type CalculatorTab = "area" | "pieces";

export function WorkCalculatorDialog({
  open,
  onOpenChange,
  itemDescription,
  onApply,
}: WorkCalculatorDialogProps) {
  const [tab, setTab] = React.useState<CalculatorTab>("area");

  // Aba 1: Área (m²)
  const [widthM, setWidthM] = React.useState("");
  const [lengthM, setLengthM] = React.useState("");

  // Aba 2: Peças / Cerâmica
  const [totalAreaM2, setTotalAreaM2] = React.useState("");
  const [pieceWidthCm, setPieceWidthCm] = React.useState("60");
  const [pieceLengthCm, setPieceLengthCm] = React.useState("60");
  const [addLossMargin, setAddLossMargin] = React.useState(true);

  React.useEffect(() => {
    if (open) {
      setTab("area");
      setWidthM("");
      setLengthM("");
      setTotalAreaM2("");
      setPieceWidthCm("60");
      setPieceLengthCm("60");
      setAddLossMargin(true);
    }
  }, [open]);

  const parsedWidth = Math.max(0, Number(widthM) || 0);
  const parsedLength = Math.max(0, Number(lengthM) || 0);
  const calculatedArea = Number((parsedWidth * parsedLength).toFixed(2));

  const parsedTotalArea = Math.max(0, Number(totalAreaM2) || 0);
  const parsedPieceW = Math.max(0, Number(pieceWidthCm) || 0);
  const parsedPieceL = Math.max(0, Number(pieceLengthCm) || 0);
  const pieceAreaM2 = (parsedPieceW / 100) * (parsedPieceL / 100);

  const rawPieces =
    parsedTotalArea > 0 && pieceAreaM2 > 0
      ? parsedTotalArea / pieceAreaM2
      : 0;
  const rawPiecesWithMargin = addLossMargin ? rawPieces * 1.1 : rawPieces;
  const calculatedPieces =
    rawPiecesWithMargin > 0
      ? Math.ceil(Number(rawPiecesWithMargin.toFixed(6)))
      : 0;

  const handleSwitchTab = (nextTab: CalculatorTab) => {
    if (nextTab === "pieces" && !totalAreaM2 && calculatedArea > 0) {
      setTotalAreaM2(String(calculatedArea));
    }
    setTab(nextTab);
  };

  const handleApplyArea = () => {
    if (calculatedArea <= 0) return;
    onApply({ quantity: calculatedArea, unit: "m²" });
    onOpenChange(false);
  };

  const handleApplyPieces = () => {
    if (calculatedPieces <= 0) return;
    onApply({ quantity: calculatedPieces, unit: "pç" });
    onOpenChange(false);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Calculadora Rápida de Obra"
      description={
        itemDescription?.trim()
          ? `Item: ${itemDescription.trim()}`
          : "Calcule metragem (m²) ou quantidade de peças/cerâmica e aplique no item."
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-2 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => handleSwitchTab("area")}
            className={`flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
              tab === "area"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Ruler className="h-4 w-4" />
            Calcular Área (m²)
          </button>
          <button
            type="button"
            onClick={() => handleSwitchTab("pieces")}
            className={`flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
              tab === "pieces"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Grid className="h-4 w-4" />
            Peças / Cerâmica
          </button>
        </div>

        {tab === "area" ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="calc-width-m">Largura (m)</Label>
                <Input
                  id="calc-width-m"
                  type="number"
                  min="0"
                  step="0.01"
                  value={widthM}
                  onChange={(e) => setWidthM(e.target.value)}
                  placeholder="Ex: 4.5"
                  autoFocus
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="calc-length-m">Comprimento / Altura (m)</Label>
                <Input
                  id="calc-length-m"
                  type="number"
                  min="0"
                  step="0.01"
                  value={lengthM}
                  onChange={(e) => setLengthM(e.target.value)}
                  placeholder="Ex: 3.2"
                />
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 flex items-center justify-between">
              <span className="text-sm text-slate-600">Área calculada</span>
              <span className="text-lg font-bold text-slate-900">
                {calculatedArea.toLocaleString("pt-BR", {
                  maximumFractionDigits: 2,
                })}{" "}
                m²
              </span>
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                variant="primary"
                disabled={calculatedArea <= 0}
                onClick={handleApplyArea}
              >
                <Calculator className="h-4 w-4" />
                Aplicar na Qtd.
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="calc-total-area">Área Total (m²)</Label>
              <Input
                id="calc-total-area"
                type="number"
                min="0"
                step="0.01"
                value={totalAreaM2}
                onChange={(e) => setTotalAreaM2(e.target.value)}
                placeholder="Ex: 24.5"
                autoFocus
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="calc-piece-w">Largura da peça (cm)</Label>
                <Input
                  id="calc-piece-w"
                  type="number"
                  min="1"
                  step="0.1"
                  value={pieceWidthCm}
                  onChange={(e) => setPieceWidthCm(e.target.value)}
                  placeholder="Ex: 60"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="calc-piece-l">Comprimento da peça (cm)</Label>
                <Input
                  id="calc-piece-l"
                  type="number"
                  min="1"
                  step="0.1"
                  value={pieceLengthCm}
                  onChange={(e) => setPieceLengthCm(e.target.value)}
                  placeholder="Ex: 60"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={addLossMargin}
                onChange={(e) => setAddLossMargin(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
              />
              +10% margem de perda / recorte
            </label>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 flex items-center justify-between">
              <div className="text-xs text-slate-500">
                <p className="text-sm font-medium text-slate-700">
                  Peças necessárias
                </p>
                {pieceAreaM2 > 0 && (
                  <p>
                    {(pieceAreaM2 * 10000).toLocaleString("pt-BR", {
                      maximumFractionDigits: 0,
                    })}{" "}
                    cm²/pç ({pieceAreaM2.toFixed(4)} m²)
                    {addLossMargin ? " • inclui +10%" : ""}
                  </p>
                )}
              </div>
              <span className="text-lg font-bold text-slate-900">
                {calculatedPieces} pç
              </span>
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Cancelar
              </Button>
              <Button
                type="button"
                variant="primary"
                disabled={calculatedPieces <= 0}
                onClick={handleApplyPieces}
              >
                <Calculator className="h-4 w-4" />
                Aplicar na Qtd.
              </Button>
            </div>
          </div>
        )}
      </div>
    </Dialog>
  );
}
