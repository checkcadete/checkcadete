"use client";

import { Col, Grid } from "@/components/layout/Grid";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/Card";
import { Icon } from "@/components/ui/Icon";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Table } from "@/components/ui/Table";
import { Toast } from "@/components/ui/Toast";
import { ViewToggle, type ListView } from "@/components/ui/ViewToggle";
import { hasMealImage, mealImageUrl } from "@/lib/meals/image";
import { MealFormModal } from "@/components/meals/MealFormModal";
import { MealImageViewer } from "@/components/meals/MealImageViewer";
import { can } from "@/lib/auth/permissions";
import { fetchCourses } from "@/lib/courses/client";
import type { Course } from "@/lib/courses/types";
import { deleteMeal, fetchAllMeals } from "@/lib/meals/client";
import { MEAL_TYPE_LABELS, type Meal, type MealType } from "@/lib/meals/types";
import { useAuthStore } from "@/store/auth-store";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";

const TABLE_MEAL_TYPES: MealType[] = [
  "BREAKFAST",
  "MORNING_SNACK",
  "LUNCH",
  "AFTERNOON_SNACK",
  "DINNER",
];

const MEAL_TAB_OPTIONS: { value: "all" | MealType; label: string }[] = [
  { value: "all", label: "Todas" },
  ...TABLE_MEAL_TYPES.map((type) => ({ value: type, label: MEAL_TYPE_LABELS[type] })),
];

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/**
 * `useSearchParams` obriga a uma fronteira Suspense no build de produção
 * (o curso escolhido vive no URL, ver `RefeicoesContent`).
 */
export default function RefeicoesPage() {
  return (
    <Suspense fallback={null}>
      <RefeicoesContent />
    </Suspense>
  );
}

function RefeicoesContent() {
  // POST/PATCH/DELETE /meals exigem MEALS:MANAGE; quem só tem VIEW apenas consulta.
  const canManage = useAuthStore((s) => can(s.user, "MEALS", "MANAGE"));

  // ---------------------------------------------------------------------
  // Seleção de curso (portão antes da página de refeições em si)
  // ---------------------------------------------------------------------
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const courseIdFromUrl = Number(searchParams.get("curso")) || null;

  // O URL é a única fonte do curso escolhido (?curso=ID). Sem o parâmetro —
  // por exemplo ao entrar pelo menu lateral — a página abre na lista de
  // cursos. "Voltar às refeições" no detalhe e o Recuar do browser trazem
  // o parâmetro e regressam à lista deste curso.
  const selectCourse = useCallback(
    (course: Course | null) => {
      // `null` como estado: é assim que o Next sincroniza o router com o URL.
      window.history.pushState(null, "", course ? `${pathname}?curso=${course.id}` : pathname);
    },
    [pathname],
  );
  const [courseSearch, setCourseSearch] = useState("");
  const [courseSortBy, setCourseSortBy] = useState<"name" | "-name">("name");
  const [courses, setCourses] = useState<Course[]>([]);
  const [isLoadingCourses, setIsLoadingCourses] = useState(true);
  const [coursesError, setCoursesError] = useState<string | null>(null);
  const selectedCourse = useMemo(
    () => (courseIdFromUrl ? (courses.find((c) => c.id === courseIdFromUrl) ?? null) : null),
    [courses, courseIdFromUrl],
  );

  // Cursos reais do campus (GET /courses)
  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      setIsLoadingCourses(true);
      setCoursesError(null);
      void fetchCourses()
        .then((result) => {
          if (!cancelled) {
            const list = result && result.length > 0 ? result : [];
            setCourses(list);
          }
        })
        .catch((err) => {
          if (!cancelled) {
            setCourses([]);
            setCoursesError(
              err instanceof Error ? err.message : "Não foi possível carregar os cursos.",
            );
          }
        })
        .finally(() => {
          if (!cancelled) setIsLoadingCourses(false);
        });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredCourses = useMemo(() => {
    let visibleCourses = [...courses];

    if (courseSearch) {
      const lowerQuery = courseSearch.toLowerCase();
      visibleCourses = visibleCourses.filter(
        (c) =>
          c.name.toLowerCase().includes(lowerQuery) || c.slug.toLowerCase().includes(lowerQuery),
      );
    }

    visibleCourses.sort((a, b) => {
      const comparison = a.name.localeCompare(b.name, "pt");
      return courseSortBy === "name" ? comparison : -comparison;
    });

    return visibleCourses;
  }, [courses, courseSearch, courseSortBy]);

  // ---------------------------------------------------------------------
  // Refeições reais do curso selecionado (GET /meals?cursusId=...)
  // ---------------------------------------------------------------------
  const [requestedPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10);
  const [activeTab, setActiveTab] = useState<"all" | MealType>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"-createdDate" | "createdDate">("-createdDate");
  const [mealView, setMealView] = useState<ListView>("table");
  const [meals, setMeals] = useState<Meal[]>([]);
  const [isLoadingMeals, setIsLoadingMeals] = useState(false);
  const [mealsError, setMealsError] = useState<string | null>(null);

  const loadMeals = useCallback(async (course: Course, isCancelled: () => boolean) => {
    setIsLoadingMeals(true);
    setMealsError(null);
    try {
      const result = await fetchAllMeals({ cursusId: course.id });
      if (!isCancelled()) {
        setMeals(result ?? []);
      }
    } catch (err) {
      if (!isCancelled()) {
        setMeals([]);
        setMealsError(
          err instanceof Error
            ? err.message
            : "Não foi possível carregar as refeições deste curso.",
        );
      }
    } finally {
      if (!isCancelled()) setIsLoadingMeals(false);
    }
  }, []);

  useEffect(() => {
    if (!selectedCourse) return;
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (!cancelled) void loadMeals(selectedCourse, () => cancelled);
    });
    return () => {
      cancelled = true;
    };
  }, [selectedCourse, loadMeals]);

  const [isMealFormOpen, setIsMealFormOpen] = useState(false);
  const [editingMeal, setEditingMeal] = useState<Meal | null>(null);
  const [mealToDelete, setMealToDelete] = useState<Meal | null>(null);
  const [viewingMeal, setViewingMeal] = useState<Meal | null>(null);
  const closeImageViewer = useCallback(() => setViewingMeal(null), []);
  const [isDeletingMeal, setIsDeletingMeal] = useState(false);
  const [toastMessage, setToastMessage] = useState<{
    title: string;
    variant: "success" | "error";
  } | null>(null);

  const filteredMeals = useMemo(() => {
    let visibleMeals = meals.filter((meal) => TABLE_MEAL_TYPES.includes(meal.type));

    if (activeTab !== "all") {
      visibleMeals = visibleMeals.filter((m) => m.type === activeTab);
    }

    if (searchQuery) {
      const lowerQuery = searchQuery.toLowerCase();
      visibleMeals = visibleMeals.filter((m) => m.name.toLowerCase().includes(lowerQuery));
    }

    visibleMeals.sort((a, b) => {
      const aTime = new Date(a.createdAt).getTime();
      const bTime = new Date(b.createdAt).getTime();
      return sortBy === "createdDate" ? aTime - bTime : bTime - aTime;
    });

    return visibleMeals;
  }, [activeTab, meals, searchQuery, sortBy]);

  // Depois de apagar a última refeição da última página, mostra a anterior.
  const currentPage = Math.min(
    requestedPage,
    Math.max(1, Math.ceil(filteredMeals.length / itemsPerPage)),
  );

  const paginationInfo = useMemo(() => {
    const totalItems = filteredMeals.length;
    const totalPages = Math.ceil(totalItems / itemsPerPage) || 1;
    const startItem = totalItems > 0 ? (currentPage - 1) * itemsPerPage + 1 : 0;
    const endItem = Math.min(currentPage * itemsPerPage, totalItems);

    return { totalItems, totalPages, startItem, endItem };
  }, [filteredMeals.length, currentPage, itemsPerPage]);

  const paginatedMeals = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredMeals.slice(start, start + itemsPerPage);
  }, [filteredMeals, currentPage, itemsPerPage]);

  const handleTabChange = (tab: "all" | MealType) => {
    setActiveTab(tab);
    setCurrentPage(1);
  };

  const openCreateMeal = () => {
    setEditingMeal(null);
    setIsMealFormOpen(true);
  };

  const openEditMeal = (meal: Meal) => {
    setEditingMeal(meal);
    setIsMealFormOpen(true);
  };

  const closeMealForm = () => {
    setIsMealFormOpen(false);
    setEditingMeal(null);
  };

  const handleMealSaved = async (_savedMeal: Meal, mode: "create" | "update") => {
    closeMealForm();
    setMeals((prev) => {
      if (mode === "create") {
        return [_savedMeal, ...prev.filter((m) => m.id !== _savedMeal.id)];
      }
      return prev.map((m) => (m.id === _savedMeal.id ? _savedMeal : m));
    });
    if (selectedCourse) await loadMeals(selectedCourse, () => false);
    if (mode === "create") {
      setActiveTab("all");
      setSortBy("-createdDate");
      setCurrentPage(1);
    }
    setToastMessage({
      title:
        mode === "create" ? "Refeição criada com sucesso." : "Refeição atualizada com sucesso.",
      variant: "success",
    });
  };

  const confirmDeleteMeal = async () => {
    if (!mealToDelete || !selectedCourse) return;
    setIsDeletingMeal(true);
    try {
      const result = await deleteMeal(mealToDelete.id);
      setMealToDelete(null);
      await loadMeals(selectedCourse, () => false);
      setToastMessage({
        title: result?.message ?? "Refeição removida com sucesso.",
        variant: "success",
      });
    } catch (error) {
      setToastMessage({
        title: error instanceof Error ? error.message : "Não foi possível remover a refeição.",
        variant: "error",
      });
    } finally {
      setIsDeletingMeal(false);
    }
  };

  const mealStats = useMemo(() => {
    const now = new Date();
    return {
      totalMeals: meals.length,
      totalQuantity: meals.reduce((total, meal) => total + meal.quantity, 0),
      mealsToday: meals.filter((meal) => isSameDay(new Date(meal.createdAt), now)).length,
    };
  }, [meals]);

  if (!selectedCourse) {
    return (
      <div className="animate-fade-in relative z-10 space-y-8">
        {/* 42 Luanda Watermark */}
        <svg
          className="pointer-events-none fixed -right-24 -bottom-32 z-0 h-128 w-128 opacity-[0.08] sm:-right-16"
          viewBox="0 0 400 400"
          fill="none"
        >
          <path d="M40 40 L200 200 L40 360" stroke="#14E8C4" strokeWidth="26" />
          <path d="M160 40 L320 200 L160 360" stroke="#5B21C4" strokeWidth="26" />
        </svg>

        {/* Hero Banner 42 Luanda */}
        <div
          className="bg-brand-purple relative overflow-hidden border border-[#3E1C7E] p-5 text-white shadow-2xl sm:p-6 md:p-8"
          style={{ clipPath: "polygon(0 0, calc(100% - 24px) 0, 100% 24px, 100% 100%, 0 100%)" }}
        >
          <div className="bg-42-stripe absolute top-0 right-0 left-0 h-1.5" />
          <div className="bg-brand-turquoise absolute top-0 bottom-0 left-0 w-2" />
          <div
            className="pointer-events-none absolute inset-0 opacity-40"
            style={{
              background:
                "linear-gradient(115deg, transparent 40%, #5B21C4 40%, #5B21C4 60%, transparent 60%)",
            }}
          />
          <div className="relative z-10">
            <Badge variant="brand" icon="Coffee">
              Cantina 42
            </Badge>
            <h1 className="mt-2 text-xl font-black tracking-tight text-white uppercase sm:text-2xl">
              <span className="text-brand-turquoise">_</span>REFEIÇÕES
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-[#E2D9F3] sm:mt-2 sm:text-sm">
              Selecione um curso para gerir as refeições dos seus cadetes.
            </p>
          </div>
        </div>

        {coursesError && (
          <div className="border border-red-500/40 bg-red-500/10 p-4 text-sm font-bold text-red-400">
            {coursesError}
          </div>
        )}

        <div className="flex flex-col items-start justify-between gap-4 border-b border-[#3E1C7E] pb-px sm:flex-row sm:items-end">
          <h2 className="text-text-primary flex flex-wrap items-baseline gap-x-2 px-1 py-2 text-sm font-black tracking-wider uppercase">
            Selecionar Curso
            <span className="text-text-muted text-xs font-bold normal-case">
              {isLoadingCourses ? "a carregar..." : `${courses.length} disponíveis no Intra`}
            </span>
          </h2>

          <div className="flex w-full gap-2 sm:w-auto">
            <Input
              placeholder="Pesquisar cursos..."
              value={courseSearch}
              onChange={(e) => setCourseSearch(e.target.value)}
              className="w-full sm:w-64"
            />
            <Button
              variant="outline"
              onClick={() => setCourseSortBy(courseSortBy === "name" ? "-name" : "name")}
              iconLeft="ArrowUpDown"
            >
              {courseSortBy === "name" ? "Z-A" : "A-Z"}
            </Button>
          </div>
        </div>

        <Grid cols={12} gap="lg">
          {filteredCourses.map((course) => (
            <Col span={12} mdSpan={6} lgSpan={4} key={course.id}>
              <Card
                elevation="md"
                radius="lg"
                cutCorner
                className="hover:border-brand-turquoise h-full cursor-pointer transition-colors"
                onClick={() => {
                  selectCourse(course);
                  setCurrentPage(1);
                }}
              >
                <CardHeader className="border-border/50 border-b pb-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="bg-secondary/20 shrink-0 rounded p-2">
                      <Icon name="BookOpen" size="md" className="text-brand-turquoise" />
                    </div>
                    <CardTitle className="text-text-primary min-w-0 text-lg font-black wrap-break-word uppercase">
                      {course.name}
                    </CardTitle>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4 pt-4">
                  <p className="text-text-secondary font-mono text-sm">{course.slug}</p>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-text-muted block font-bold uppercase">
                        ID do Cursus
                      </span>
                      <Badge variant="outline" size="sm" className="mt-1">
                        #{course.id}
                      </Badge>
                    </div>
                    <div>
                      <span className="text-text-muted block font-bold uppercase">Criado em</span>
                      <div className="text-text-primary mt-1 font-medium">
                        {new Date(course.created_at).toLocaleDateString("pt-BR")}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Col>
          ))}
          {isLoadingCourses && (
            <Col span={12}>
              <div className="text-text-secondary py-12 text-center text-sm font-bold uppercase">
                A carregar cursos...
              </div>
            </Col>
          )}
          {!isLoadingCourses && filteredCourses.length === 0 && (
            <Col span={12}>
              <div className="py-12 text-center">
                <Icon name="BookX" size="xl" className="text-text-muted mx-auto mb-2" />
                <p className="text-text-secondary font-bold uppercase">Nenhum curso encontrado</p>
              </div>
            </Col>
          )}
        </Grid>
      </div>
    );
  }

  return (
    <div className="animate-fade-in relative z-10 space-y-8">
      {/* 42 Luanda Watermark */}
      <svg
        className="pointer-events-none fixed -right-24 -bottom-32 z-0 h-128 w-128 opacity-[0.08] sm:-right-16"
        viewBox="0 0 400 400"
        fill="none"
      >
        <path d="M40 40 L200 200 L40 360" stroke="#14E8C4" strokeWidth="26" />
        <path d="M160 40 L320 200 L160 360" stroke="#5B21C4" strokeWidth="26" />
      </svg>

      {/* Hero Banner 42 Luanda */}
      <div
        className="bg-brand-purple relative overflow-hidden border border-[#3E1C7E] p-5 text-white shadow-2xl sm:p-6 md:p-8"
        style={{ clipPath: "polygon(0 0, calc(100% - 24px) 0, 100% 24px, 100% 100%, 0 100%)" }}
      >
        <div className="bg-42-stripe absolute top-0 right-0 left-0 h-1.5" />
        <div className="bg-brand-turquoise absolute top-0 bottom-0 left-0 w-2" />
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            background:
              "linear-gradient(115deg, transparent 40%, #5B21C4 40%, #5B21C4 60%, transparent 60%)",
          }}
        />
        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <Badge variant="brand" icon="Coffee">
                {selectedCourse.name}
              </Badge>
              <span className="text-brand-turquoise text-xs font-extrabold tracking-widest uppercase">
                42 Network Luanda
              </span>
            </div>
            <h1 className="text-xl font-black tracking-tight text-white uppercase sm:text-2xl">
              <span className="text-brand-turquoise">_</span>REFEIÇÕES
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-[#E2D9F3] sm:mt-2 sm:text-sm">
              Gestão e visualização de refeições, avaliações dos cadetes e controle de consumo.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
            {canManage && (
              <Button
                variant="outline"
                iconLeft="Plus"
                size="sm"
                className="min-w-36 flex-1 lg:flex-none"
                onClick={openCreateMeal}
              >
                Nova Refeição
              </Button>
            )}
            <Button
              variant="outline"
              iconLeft="ArrowLeft"
              size="sm"
              className="min-w-36 flex-1 lg:flex-none"
              onClick={() => selectCourse(null)}
            >
              Trocar Curso
            </Button>
          </div>
        </div>
      </div>

      <Grid cols={12} gap="lg">
        <Col span={12} mdSpan={4}>
          <Card elevation="sm" radius="lg" className="h-full">
            <CardHeader className="flex flex-row items-start justify-between gap-2 pb-2">
              <CardTitle className="text-text-primary min-w-0 text-xs font-black uppercase sm:text-sm">
                Total de Refeições
              </CardTitle>
              <Icon name="Coffee" size="md" className="text-brand-turquoise shrink-0" />
            </CardHeader>
            <CardContent>
              <div className="text-brand-purple-vibrant dark:text-brand-turquoise text-2xl font-black sm:text-3xl">
                {mealStats.totalMeals}
              </div>
              <p className="text-text-secondary mt-1 text-xs">Refeições registadas no sistema</p>
            </CardContent>
          </Card>
        </Col>

        <Col span={12} mdSpan={4}>
          <Card elevation="sm" radius="lg" className="h-full">
            <CardHeader className="flex flex-row items-start justify-between gap-2 pb-2">
              <CardTitle className="text-text-primary min-w-0 text-xs font-black uppercase sm:text-sm">
                Refeições Hoje
              </CardTitle>
              <Icon name="CalendarClock" size="md" className="text-brand-turquoise shrink-0" />
            </CardHeader>
            <CardContent>
              <div className="text-brand-purple-vibrant dark:text-brand-turquoise text-2xl font-black sm:text-3xl">
                {mealStats.mealsToday}
              </div>
              <p className="text-text-secondary mt-1 text-xs">Registadas no dia de hoje</p>
            </CardContent>
          </Card>
        </Col>

        <Col span={12} mdSpan={4}>
          <Card elevation="sm" radius="lg" className="h-full">
            <CardHeader className="flex flex-row items-start justify-between gap-2 pb-2">
              <CardTitle className="text-text-primary min-w-0 text-xs font-black uppercase sm:text-sm">
                Porções Produzidas
              </CardTitle>
              <Icon name="Database" size="md" className="text-brand-turquoise shrink-0" />
            </CardHeader>
            <CardContent>
              <div className="text-brand-purple-vibrant dark:text-brand-turquoise text-2xl font-black sm:text-3xl">
                {mealStats.totalQuantity}
              </div>
              <p className="text-text-secondary mt-1 text-xs">Total de porções disponibilizadas</p>
            </CardContent>
          </Card>
        </Col>
      </Grid>

      {/* Custom Tabs */}
      <div className="flex flex-col items-stretch justify-between gap-4 border-b border-[#3E1C7E] pb-px lg:flex-row lg:items-end">
        <div className="flex items-center gap-2 overflow-x-auto">
          {MEAL_TAB_OPTIONS.map((tab) => (
            <button
              key={tab.value}
              onClick={() => handleTabChange(tab.value)}
              className={`shrink-0 px-3 py-2 text-xs font-black tracking-wider whitespace-nowrap uppercase transition-colors sm:px-4 sm:text-sm ${
                activeTab === tab.value
                  ? "text-brand-on-surface border-brand-turquoise border-b-2"
                  : "text-text-secondary hover:text-text-primary"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex w-full items-center gap-2 pb-2 lg:w-auto">
          <div className="min-w-0 flex-1 lg:w-64 lg:flex-none">
            <Input
              placeholder="Pesquisar refeições..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full"
            />
          </div>
          <Button
            variant="outline"
            onClick={() => setSortBy(sortBy === "-createdDate" ? "createdDate" : "-createdDate")}
            iconLeft="ArrowUpDown"
            aria-label={sortBy === "-createdDate" ? "Mais Recente" : "Mais Antiga"}
            title={sortBy === "-createdDate" ? "Mais Recente" : "Mais Antiga"}
          >
            <span className="hidden sm:inline">
              {sortBy === "-createdDate" ? "Mais Recente" : "Mais Antiga"}
            </span>
          </Button>
          <ViewToggle value={mealView} onChange={setMealView} />
        </div>
      </div>

      <Card elevation="md" radius="lg" cutCorner>
        <CardHeader>
          <CardTitle>LISTA DE REFEIÇÕES</CardTitle>
          <CardDescription>
            {mealsError
              ? mealsError
              : `Mostrando ${paginationInfo.startItem} a ${paginationInfo.endItem} de ${paginationInfo.totalItems} refeições`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoadingMeals ? (
            <p className="text-text-muted p-8 text-center text-sm">A carregar refeições...</p>
          ) : (
            <>
              {mealView === "cards" ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {paginatedMeals.map((meal) => {
                    const imageUrl = mealImageUrl(meal);
                    return (
                      <div
                        key={meal.id}
                        className="border-border/60 bg-secondary/10 hover:border-brand-turquoise flex flex-col overflow-hidden border transition-colors"
                      >
                        {/* Foto da refeição (ver lib/meals/image.ts). */}
                        <div className="bg-secondary/30 relative flex h-36 items-center justify-center overflow-hidden">
                          {imageUrl ? (
                            <button
                              type="button"
                              onClick={() => setViewingMeal(meal)}
                              aria-label={`Ver foto de ${meal.name}`}
                              className="group relative h-full w-full cursor-zoom-in"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={imageUrl}
                                alt={meal.name}
                                className="h-full w-full object-cover"
                              />
                              <span className="absolute right-2 bottom-2 bg-black/60 p-1.5 text-white opacity-0 transition-opacity group-hover:opacity-100">
                                <Icon name="Maximize2" size="xs" />
                              </span>
                            </button>
                          ) : (
                            <div className="flex flex-col items-center gap-1 text-center">
                              <Icon
                                name={hasMealImage(meal.imageKey) ? "Camera" : "ImageOff"}
                                size="lg"
                                className="text-text-muted"
                              />
                              <span className="text-text-muted text-[10px] font-bold uppercase">
                                {hasMealImage(meal.imageKey) ? "Foto registada" : "Sem foto"}
                              </span>
                            </div>
                          )}
                          <Badge
                            variant={meal.type === "LUNCH" ? "brand" : "outline"}
                            size="sm"
                            className="absolute top-2 left-2"
                          >
                            {MEAL_TYPE_LABELS[meal.type]}
                          </Badge>
                        </div>

                        <div className="flex flex-1 flex-col gap-3 p-4">
                          <div>
                            <div
                              className="text-text-primary font-black wrap-break-word"
                              title={meal.name}
                            >
                              {meal.name}
                            </div>
                            <div className="text-text-muted mt-0.5 text-xs">
                              {new Date(meal.createdAt).toLocaleString("pt-BR", {
                                day: "2-digit",
                                month: "2-digit",
                                year: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </div>
                          </div>

                          <div className="border-border/50 flex items-center gap-2 border-t pt-3">
                            <Icon name="Database" size="xs" className="text-brand-turquoise" />
                            <span className="text-text-primary text-sm font-black">
                              {meal.quantity}
                            </span>
                            <span className="text-text-muted text-xs">porções</span>
                          </div>

                          <div className="border-border/50 mt-auto flex items-center gap-2 border-t pt-3">
                            <Link href={`/backoffice/refeicoes/${meal.id}`} className="flex-1">
                              <Button variant="ghost" size="sm" iconLeft="Eye" className="w-full">
                                Ver
                              </Button>
                            </Link>
                            {canManage && (
                              <>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  iconLeft="Pencil"
                                  onClick={() => openEditMeal(meal)}
                                >
                                  Editar
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  iconLeft="Trash2"
                                  className="text-red-400 hover:text-red-300"
                                  onClick={() => setMealToDelete(meal)}
                                >
                                  Apagar
                                </Button>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="w-full">
                  <Table
                    data={paginatedMeals}
                    keyExtractor={(meal) => meal.id}
                    columns={[
                      {
                        key: "name",
                        header: "Refeição",
                        render: (meal) => (
                          <span className="text-text-primary font-bold">{meal.name}</span>
                        ),
                      },
                      {
                        key: "type",
                        header: "Tipo",
                        render: (meal) => (
                          <Badge variant={meal.type === "LUNCH" ? "brand" : "outline"} size="sm">
                            {MEAL_TYPE_LABELS[meal.type]}
                          </Badge>
                        ),
                      },
                      {
                        key: "quantity",
                        header: "Porções",
                        render: (meal) => (
                          <span className="text-text-secondary font-medium">{meal.quantity}</span>
                        ),
                      },
                      {
                        key: "imageKey",
                        header: "Foto",
                        render: (meal) =>
                          mealImageUrl(meal) ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setViewingMeal(meal);
                              }}
                              className="text-brand-turquoise flex items-center gap-1 hover:underline"
                            >
                              <Icon name="Camera" size="xs" />
                              <span className="text-xs font-bold">Ver foto</span>
                            </button>
                          ) : meal.imageKey ? (
                            <span className="text-brand-turquoise flex items-center gap-1">
                              <Icon name="Camera" size="xs" />
                              <span className="text-xs font-bold">Registada</span>
                            </span>
                          ) : (
                            <span className="text-text-muted text-xs">—</span>
                          ),
                      },
                      {
                        key: "createdAt",
                        header: "Data e hora",
                        render: (meal) => (
                          <span className="text-sm">
                            {new Date(meal.createdAt).toLocaleString("pt-BR", {
                              day: "2-digit",
                              month: "2-digit",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        ),
                      },
                      {
                        key: "id",
                        header: "Ações",
                        render: (meal) => (
                          <div className="flex flex-wrap items-center gap-1">
                            <Link href={`/backoffice/refeicoes/${meal.id}`}>
                              <Button variant="ghost" size="sm" iconLeft="Eye">
                                Ver
                              </Button>
                            </Link>
                            {canManage && (
                              <>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  iconLeft="Pencil"
                                  onClick={() => openEditMeal(meal)}
                                >
                                  Editar
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  iconLeft="Trash2"
                                  className="text-red-400 hover:text-red-300"
                                  onClick={() => setMealToDelete(meal)}
                                >
                                  Apagar
                                </Button>
                              </>
                            )}
                          </div>
                        ),
                      },
                    ]}
                  />
                </div>
              )}

              {filteredMeals.length === 0 && (
                <p className="text-text-muted p-8 text-center text-sm">
                  Nenhuma refeição encontrada.
                </p>
              )}

              <div className="mt-4 flex items-center justify-between gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  iconLeft="ChevronLeft"
                  onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                  disabled={currentPage === 1}
                >
                  Anterior
                </Button>
                <span className="text-text-secondary text-center text-xs font-bold sm:text-sm">
                  Página {currentPage} de {paginationInfo.totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  iconRight="ChevronRight"
                  onClick={() =>
                    setCurrentPage(Math.min(paginationInfo.totalPages, currentPage + 1))
                  }
                  disabled={currentPage === paginationInfo.totalPages}
                >
                  Próximo
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <MealImageViewer
        imageUrl={viewingMeal ? mealImageUrl(viewingMeal) : null}
        title={viewingMeal?.name}
        onClose={closeImageViewer}
      />

      <MealFormModal
        isOpen={isMealFormOpen}
        onClose={closeMealForm}
        meal={editingMeal}
        cursusId={Number(selectedCourse.id)}
        onSaved={handleMealSaved}
      />

      <Modal
        isOpen={mealToDelete !== null}
        onClose={() => setMealToDelete(null)}
        title="Apagar Refeição"
        description={
          mealToDelete
            ? `Tem a certeza que deseja apagar "${mealToDelete.name}"? Esta ação não pode ser revertida.`
            : undefined
        }
        footer={
          <>
            <Button variant="ghost" onClick={() => setMealToDelete(null)} disabled={isDeletingMeal}>
              Cancelar
            </Button>
            <Button variant="destructive" isLoading={isDeletingMeal} onClick={confirmDeleteMeal}>
              Apagar Definitivamente
            </Button>
          </>
        }
      >
        {mealToDelete && (
          <div className="flex items-center gap-3 rounded-md border border-red-500/30 bg-red-500/5 p-4">
            <Icon name="AlertTriangle" size="md" className="shrink-0 text-red-400" />
            <p className="text-text-secondary text-sm">
              Os registos de recepção e avaliações associados a esta refeição também serão
              removidos.
            </p>
          </div>
        )}
      </Modal>

      {toastMessage && (
        <Toast
          variant={toastMessage.variant}
          title={toastMessage.title}
          onClose={() => setToastMessage(null)}
        />
      )}
    </div>
  );
}
