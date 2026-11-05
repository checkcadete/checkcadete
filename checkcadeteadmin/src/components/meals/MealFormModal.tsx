"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { CameraCaptureModal } from "@/components/ui/CameraCaptureModal";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { createMeal, updateMeal } from "@/lib/meals/client";
import { MEAL_TYPE_LABELS, MEAL_TYPES, type Meal, type MealType } from "@/lib/meals/types";

// Espelha o ParseFilePipe do POST/PATCH /meals: FileTypeValidator e MaxFileSizeValidator (5 MB).
const ACCEPTED_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const MEAL_TYPE_OPTIONS = MEAL_TYPES.map((type) => ({
  value: type,
  label: MEAL_TYPE_LABELS[type],
}));

export interface MealFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** null cria uma nova refeição; um Meal existente edita-a. */
  meal: Meal | null;
  /** ID do curso — só é usado ao criar (a edição mantém o curso da refeição). */
  cursusId: number;
  onSaved: (meal: Meal, mode: "create" | "update") => void;
}

/**
 * Formulário partilhado de criação/edição de refeição, usado tanto na lista
 * como na página de detalhe. A foto é opcional (pode ser capturada pela
 * câmara ou carregada por upload de ficheiro no momento do registo); ao
 * editar, sem foto nova o backend mantém a imagem já associada à refeição.
 */
export function MealFormModal({ isOpen, onClose, meal, cursusId, onSaved }: MealFormModalProps) {
  const isEditing = meal !== null;
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState("");
  const [type, setType] = useState<MealType>("LUNCH");
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      setName(meal?.name ?? "");
      setQuantity(meal ? String(meal.quantity) : "");
      setType(meal?.type ?? "LUNCH");
      setError("");
      setPhoto(null);
      setPhotoPreview((current) => {
        if (current && !meal?.imageUrl?.includes(current)) URL.revokeObjectURL(current);
        return meal?.imageUrl ?? null;
      });
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, meal]);

  const handleClose = () => {
    if (isSubmitting) return;
    onClose();
  };

  const handlePhotoCaptured = (capturedPhoto: Blob) => {
    setPhotoPreview((current) => {
      if (current && !meal?.imageUrl?.includes(current)) URL.revokeObjectURL(current);
      return URL.createObjectURL(capturedPhoto);
    });
    setPhoto(capturedPhoto);
    setIsCameraOpen(false);
    setError("");
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
      setError("Por favor, selecione um ficheiro de imagem válido (PNG, JPG ou WEBP).");
      e.target.value = "";
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError("A imagem não pode ter mais de 5 MB.");
      e.target.value = "";
      return;
    }

    setPhotoPreview((current) => {
      if (current && !meal?.imageUrl?.includes(current)) URL.revokeObjectURL(current);
      return URL.createObjectURL(file);
    });
    setPhoto(file);
    setError("");
  };

  // Só descarta a foto nova: a API não tem forma de remover a imagem já
  // registada (sem ficheiro no PATCH, mantém a existente).
  const handleRemovePhoto = () => {
    setPhotoPreview((current) => {
      if (current && !meal?.imageUrl?.includes(current)) URL.revokeObjectURL(current);
      return meal?.imageUrl ?? null;
    });
    setPhoto(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const parsedQuantity = Number(quantity);
    if (!name.trim() || !Number.isInteger(parsedQuantity) || parsedQuantity < 1) {
      setError("Informe o nome da refeição e uma quantidade válida de porções.");
      return;
    }

    setIsSubmitting(true);
    try {
      const saved = isEditing
        ? await updateMeal(meal.id, {
            name: name.trim(),
            type,
            quantity: parsedQuantity,
            image: photo ?? undefined,
          })
        : await createMeal({
            name: name.trim(),
            type,
            quantity: parsedQuantity,
            cursusId,
            image: photo ?? undefined,
          });

      onSaved(saved, isEditing ? "update" : "create");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isEditing
            ? "Não foi possível atualizar a refeição."
            : "Não foi possível criar a refeição.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={handleClose}
        title={isEditing ? "Editar Refeição" : "Nova Refeição"}
        description={
          isEditing
            ? "Deixe a foto por preencher para manter a imagem já registada."
            : "A data e a hora são registadas automaticamente ao criar a refeição. A foto é opcional."
        }
        footer={
          <>
            <Button variant="ghost" onClick={handleClose} disabled={isSubmitting}>
              Cancelar
            </Button>
            <Button
              type="submit"
              form="meal-form"
              iconLeft={isEditing ? "Save" : "Plus"}
              isLoading={isSubmitting}
            >
              {isEditing ? "Guardar Alterações" : "Criar Refeição"}
            </Button>
          </>
        }
      >
        <form id="meal-form" className="space-y-5" onSubmit={handleSubmit}>
          <Input
            label="Nome da refeição"
            placeholder="Ex.: Frango grelhado com arroz"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setError("");
            }}
            iconLeft="Utensils"
            autoFocus
            required
          />
          <Input
            label="Quantidade de porções"
            type="number"
            min="1"
            step="1"
            placeholder="Ex.: 120"
            value={quantity}
            onChange={(event) => {
              setQuantity(event.target.value);
              setError("");
            }}
            iconLeft="Hash"
            required
          />
          <div className="space-y-1.5">
            <p className="text-text-primary flex items-center gap-1 text-xs font-black tracking-wider uppercase">
              <span className="text-[#14E8C4]">_</span>Tipo de refeição
            </p>
            <Select
              value={type}
              onChange={(value) => setType(value as MealType)}
              options={MEAL_TYPE_OPTIONS}
            />
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-text-primary flex flex-wrap items-center gap-1 text-xs font-black tracking-wider uppercase">
                <span className="text-[#14E8C4]">_</span>Foto da refeição
                <span className="text-text-muted font-normal normal-case">(opcional)</span>
              </p>
              {photo && (
                <button
                  type="button"
                  onClick={handleRemovePhoto}
                  className="text-text-muted flex cursor-pointer items-center gap-1 text-xs transition-colors hover:text-red-400"
                >
                  <Icon name="Trash2" size="xs" />
                  <span>{isEditing && meal?.imageUrl ? "Descartar foto nova" : "Remover foto"}</span>
                </button>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={handleFileUpload}
            />

            {photoPreview ? (
              <div className="space-y-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photoPreview}
                  alt="Foto da refeição"
                  className="aspect-video w-full rounded-md border border-[#3E1C7E] object-cover"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    iconLeft="Upload"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    Fazer upload de outra imagem
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    iconLeft="Camera"
                    onClick={() => setIsCameraOpen(true)}
                  >
                    Tirar com a câmara
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  iconLeft="Upload"
                  onClick={() => fileInputRef.current?.click()}
                >
                  Fazer upload de imagem
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  iconLeft="Camera"
                  onClick={() => setIsCameraOpen(true)}
                >
                  Abrir câmara
                </Button>
              </div>
            )}
          </div>

          {error && <p className="text-xs font-semibold text-red-500">{error}</p>}
        </form>
      </Modal>

      <CameraCaptureModal
        isOpen={isCameraOpen}
        onClose={() => setIsCameraOpen(false)}
        title="Fotografar Refeição"
        description="Capture uma foto da refeição no momento do registo."
        onCapture={handlePhotoCaptured}
      />
    </>
  );
}
