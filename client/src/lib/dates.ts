import { axiosConfig } from "@/config/axiosConfig";
import { DateInterface } from "@/interfaces/Dates";

export interface DatesQuery {
  search?: string;
  category?: string;
  done?: string;
  sortBy?: string;
  sortOrder?: string;
}

export interface DatesPage {
  dates: DateInterface[];
  /** Number of dates matching the filters. */
  count: number;
  /** Number of dates of the user, whatever the filters. */
  total: number;
}

// Largest page the server accepts
const MAX_PAGE_SIZE = 500;

export const fetchDatesPage = async (query: DatesQuery, size: number, page = 0): Promise<DatesPage> => {
  const response = await axiosConfig.get<DatesPage>("/dates", { params: { ...query, size, page } });
  return response.data;
};

export const fetchAllDates = async (query: DatesQuery): Promise<DatesPage> => {
  const result = await fetchDatesPage(query, MAX_PAGE_SIZE);
  for (let page = 1; page * MAX_PAGE_SIZE < result.count; page++) {
    const next = await fetchDatesPage(query, MAX_PAGE_SIZE, page);
    result.dates.push(...next.dates);
  }
  return result;
};
