import { useTranslation } from "react-i18next";
import { useState, useEffect, useCallback, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { DateInterface } from "@/interfaces/Dates";
import { CategoryInterface } from "@/interfaces/Category";
import { axiosConfig } from "@/config/axiosConfig";
import { fetchAllDates, fetchDatesPage } from "@/lib/dates";
import { toast } from "sonner";
import { DateCard } from "@/components/customs/DateCard";
import { StarterChoice } from "@/components/customs/StarterChoice";
import { FilterBar } from "@/components/customs/FilterBar";
import { DateForm } from "@/components/customs/DateForm";
import { CompletionDialog } from "@/components/customs/CompletionDialog";
import { CategoryManager } from "@/components/customs/CategoryManager";
import { Button } from "@/components/ui/button";
import { Plus, Settings } from "lucide-react";

export const DateIdeas = () => {
    const { t } = useTranslation();
    const [dates, setDates] = useState<DateInterface[]>([]);
    // null until the server has answered, so as not to take a failure for an empty list
    const [total, setTotal] = useState<number | null>(null);
    const [categories, setCategories] = useState<CategoryInterface[]>([]);
    const [loading, setLoading] = useState(true);

    // Filters
    const [selectedCategory, setSelectedCategory] = useState("all");
    const [selectedStatus, setSelectedStatus] = useState("all");
    const [sortBy, setSortBy] = useState("title"); // Default to alphabetical
    const [sortOrder, setSortOrder] = useState("asc");
    const [searchQuery, setSearchQuery] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [pageSize, setPageSize] = useState("25");

    // Dialogs
    // The home page can ask to open the form
    const location = useLocation();
    const navigate = useNavigate();
    const [formOpen, setFormOpen] = useState(location.state?.create === true);
    const [completionOpen, setCompletionOpen] = useState(false);
    const [categoryManagerOpen, setCategoryManagerOpen] = useState(false);
    const [selectedDate, setSelectedDate] = useState<DateInterface | null>(null);

    const fetchCategories = async () => {
        try {
            const response = await axiosConfig.get("/categories");
            setCategories(response.data);
        } catch (error: any) {
            toast.error(t(error.response?.data?.error || "errors.fetch_failed"));
        }
    };

    // Answers can arrive out of order when the filters change quickly: only the last request counts
    const lastRequest = useRef(0);

    const fetchDates = useCallback(async () => {
        const request = ++lastRequest.current;
        const query = {
            search: debouncedSearch,
            category: selectedCategory,
            done: selectedStatus,
            sortBy,
            sortOrder,
        };

        try {
            const result = pageSize === "all" ? await fetchAllDates(query) : await fetchDatesPage(query, Number(pageSize));
            if (request !== lastRequest.current) return;
            setDates(result.dates);
            setTotal(result.total);
        } catch (error: any) {
            if (request !== lastRequest.current) return;
            toast.error(t(error.response?.data?.error || "errors.fetch_failed"));
        } finally {
            setLoading(false);
        }
    }, [t, debouncedSearch, selectedCategory, selectedStatus, sortBy, sortOrder, pageSize]);

    useEffect(() => {
        const timeout = setTimeout(() => setDebouncedSearch(searchQuery.trim()), 300);
        return () => clearTimeout(timeout);
    }, [searchQuery]);

    useEffect(() => {
        fetchCategories();
        // Forget the request, or reloading the page would open the form again
        if (location.state?.create) navigate(".", { replace: true, state: null });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    useEffect(() => {
        fetchDates();
    }, [fetchDates]);

    const getCategoryColor = (categoryName: string) => {
        const category = categories.find(c => c.name === categoryName);
        return category?.color;
    };

    const handleToggle = (date: DateInterface) => {
        if (!date.done) {
            setSelectedDate(date);
            setCompletionOpen(true);
        } else {
            handleUndoComplete(date);
        }
    };

    const handleComplete = async (date: DateInterface, realisationDate: string) => {
        try {
            await axiosConfig.patch(`/dates/${date._id}/toggle`, {
                done: true,
                date_realised: realisationDate,
            });
            toast.success(t("dates.messages.marked_complete"));
            fetchDates();
        } catch (error: any) {
            toast.error(t(error.response?.data?.error || "errors.update_failed"));
        }
    };

    const handleUndoComplete = async (date: DateInterface) => {
        try {
            await axiosConfig.patch(`/dates/${date._id}/toggle`, { done: false });
            toast.success(t("dates.messages.marked_pending"));
            fetchDates();
        } catch (error: any) {
            toast.error(t(error.response?.data?.error || "errors.update_failed"));
        }
    };

    const handleEdit = (date: DateInterface) => {
        setSelectedDate(date);
        setFormOpen(true);
    };

    const handleDelete = async (date: DateInterface) => {
        try {
            await axiosConfig.delete(`/dates/${date._id}`);
            toast.success(t("dates.messages.deleted"));
            fetchDates();
        } catch (error: any) {
            toast.error(t(error.response?.data?.error || "errors.delete_failed"));
        }
    };

    const handleCreate = () => {
        setSelectedDate(null);
        setFormOpen(true);
    };

    const handleFormSubmit = async (data: { title: string; notes: string; category: string }) => {
        try {
            if (selectedDate) {
                await axiosConfig.put(`/dates/${selectedDate._id}`, data);
                toast.success(t("dates.messages.updated"));
            } else {
                await axiosConfig.post("/dates", data);
                toast.success(t("dates.messages.created"));
            }
            fetchDates();
        } catch (error: any) {
            toast.error(t(error.response?.data?.error || "errors.save_failed"));
        }
    };

    const handleSortChange = (newSortBy: string, newSortOrder: string) => {
        setSortBy(newSortBy);
        setSortOrder(newSortOrder);
    };

    const handleCreateCategory = async (data: { name: string; color: string }) => {
        try {
            await axiosConfig.post("/categories", data);
            toast.success(t("categories.messages.created"));
            await fetchCategories();
        } catch (error: any) {
            toast.error(t(error.response?.data?.error || "errors.save_failed"));
            throw error;
        }
    };

    if (loading) {
        return <div className="flex justify-center p-8">{t("common.loading")}</div>;
    }

    return (
        <div className="container mx-auto p-4 pb-24 max-w-7xl">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
                <div>
                    <h1 className="text-3xl font-bold bg-gradient-to-r from-sidebar-accent-foreground to-pink-300 bg-clip-text text-transparent">
                        {t("pages.dateIdeas.title")}
                    </h1>
                    <p className="text-sm text-muted-foreground mt-1">
                        {dates.length} / {total ?? 0} {t("dates.filters.results")}
                    </p>
                </div>
                <div className="flex gap-2">
                    <Button variant="outline" onClick={() => setCategoryManagerOpen(true)} className="gap-2 flex-1 sm:flex-none">
                        <Settings className="h-4 w-4" />
                        <span className="hidden sm:inline">{t("categories.manage.button")}</span>
                        <span className="sm:hidden">{t("categories.manage.button") || t("categories.manage.button")}</span>
                    </Button>
                    <Button onClick={handleCreate} className="gap-2 flex-1 sm:flex-none">
                        <Plus className="h-4 w-4" />
                        {t("dates.actions.add")}
                    </Button>
                </div>
            </div>

            {total === 0 ? (
                <StarterChoice onAdded={fetchDates} onStartFromScratch={handleCreate} />
            ) : (
                <>
                    <FilterBar
                        categories={categories}
                        selectedCategory={selectedCategory}
                        selectedStatus={selectedStatus}
                        sortBy={sortBy}
                        sortOrder={sortOrder}
                        searchQuery={searchQuery}
                        pageSize={pageSize}
                        onCategoryChange={setSelectedCategory}
                        onStatusChange={setSelectedStatus}
                        onSortChange={handleSortChange}
                        onSearchChange={setSearchQuery}
                        onPageSizeChange={setPageSize}
                    />

                    {dates.length === 0 ? (
                        <div className="text-center py-12 text-muted-foreground">
                            <p>{searchQuery ? t("dates.empty.no_results") : t("dates.empty.title")}</p>
                            {!searchQuery && (
                                <Button variant="link" onClick={handleCreate}>
                                    {t("dates.empty.action")}
                                </Button>
                            )}
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {dates.map((date) => (
                                <DateCard
                                    key={date._id}
                                    date={date}
                                    onToggle={handleToggle}
                                    onEdit={handleEdit}
                                    onDelete={handleDelete}
                                    categoryColor={getCategoryColor(date.category)}
                                />
                            ))}
                        </div>
                    )}
                </>
            )}

            <DateForm
                open={formOpen}
                onOpenChange={setFormOpen}
                date={selectedDate}
                categories={categories}
                onSubmit={handleFormSubmit}
                onCreateCategory={handleCreateCategory}
                onImagesChange={(images) => {
                    if (selectedDate) {
                        setSelectedDate({ ...selectedDate, images });
                        setDates(prev => prev.map(d =>
                            d._id === selectedDate._id ? { ...d, images } : d
                        ));
                    }
                }}
            />

            <CompletionDialog
                open={completionOpen}
                onOpenChange={setCompletionOpen}
                date={selectedDate}
                onConfirm={handleComplete}
            />

            <CategoryManager
                open={categoryManagerOpen}
                onOpenChange={setCategoryManagerOpen}
                categories={categories}
                onCategoriesChange={() => {
                    fetchCategories();
                    // Renaming a category also changes the dates that use it
                    fetchDates();
                }}
            />
        </div>
    );
};
