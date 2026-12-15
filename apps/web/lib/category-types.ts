export const categoryTypes = ["expense", "income"] as const;

export type CategoryType = (typeof categoryTypes)[number];

export type Category = {
  id: string;
  name: string;
  type: CategoryType;
  color: string;
  icon: string;
  description: string;
  createdAt?: string;
};
