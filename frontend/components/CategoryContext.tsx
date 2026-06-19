"use client";

import { createContext, useContext } from "react";

export interface CategoryContextValue {
  category: string;
  setCategory: (cat: string) => void;
}

export const CategoryContext = createContext<CategoryContextValue>({
  category: "all",
  setCategory: () => {},
});

export function useCategory() {
  return useContext(CategoryContext);
}
