"use client";

import * as React from "react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { CONSTRUCTION_UNITS, getErrorMessage } from "@/lib/utils";
import type { CatalogItem } from "@/types/database";

interface CatalogFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialData?: CatalogItem | null;
  onSave: (
    data: Omit<CatalogItem, "id" | "created_at" | "user_id">
  ) => Promise<void>;
}

const CATEGORIES = [
  "Mão de Obra",
  "Material",
  "Alimentação / Extras",
  "Serviço",
  "Produto",
  "Outro",
];

export function CatalogFormDialog({
  open,
  onOpenChange,
  initialData,
  onSave,
}: CatalogFormDialogProps) {
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [unit, setUnit] = React.useState("un");
  const [unitPrice, setUnitPrice] = React.useState("0");
  const [category, setCategory] = React.useState("Mão de Obra");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState("");

  React.useEffect(() => {
    if (open) {
      setName(initialData?.name ?? "");
      setDescription(initialData?.description ?? "");
      setUnit(initialData?.unit ?? "un");
      setUnitPrice(String(initialData?.unit_price ?? 0));
      setCategory(initialData?.category ?? "Mão de Obra");
      setError("");
    }
  }, [open, initialData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setError("");
    setSaving(true);
    try {
      await onSave({
        name: name.trim(),
        description: description.trim(),
        unit,
        unit_price: Number(unitPrice) || 0,
        category,
      });
      onOpenChange(false);
    } catch (err) {
      setError(getErrorMessage(err, "Erro ao salvar item do catálogo."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={initialData ? "Editar Item do Catálogo" : "Novo Item do Catálogo"}
      description="Cadastre serviços ou produtos para adicionar rapidamente aos orçamentos."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="item-name">Nome do Item / Serviço *</Label>
          <Input
            id="item-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ex: Assentamento de porcelanato, Cimento CP-II"
            required
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="item-category">Categoria</Label>
            <Select
              id="item-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {!CATEGORIES.includes(category) && category && (
                <option value={category}>{category}</option>
              )}
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="item-unit">Unidade</Label>
            <Select
              id="item-unit"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
            >
              {!CONSTRUCTION_UNITS.includes(
                unit as (typeof CONSTRUCTION_UNITS)[number]
              ) &&
                unit && <option value={unit}>{unit}</option>}
              {CONSTRUCTION_UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="item-price">Valor Unitário (R$)</Label>
            <Input
              id="item-price"
              type="number"
              step="0.01"
              min="0"
              value={unitPrice}
              onChange={(e) => setUnitPrice(e.target.value)}
              required
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="item-desc">Especificação / Descrição</Label>
          <Textarea
            id="item-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Ex: 60x60cm, 50kg, ou detalhes do serviço..."
            rows={2}
          />
        </div>

        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            Cancelar
          </Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving ? "Salvando..." : "Salvar Item"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
