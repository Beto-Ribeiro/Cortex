import type { ReactNode } from 'react';
import { Table, type TableColumn } from '@astryxdesign/core/Table';

export interface DataTableColumn<T> {
  key: string;
  header: string;
  width?: number | string;
  renderCell?: (item: T) => ReactNode;
}

export interface DataTableProps<T extends object> {
  data: T[];
  columns: DataTableColumn<T>[];
  idKey: (keyof T & string) | ((item: T) => string | number);
  hasHover?: boolean;
}

export function DataTable<T extends object>({
  data,
  columns,
  idKey,
  hasHover = true,
}: DataTableProps<T>) {
  const mappedData = data as Array<T & Record<string, unknown>>;
  const mappedColumns = columns as unknown as TableColumn<T & Record<string, unknown>>[];
  const mappedIdKey = idKey as unknown as
    | (keyof (T & Record<string, unknown>) & string)
    | ((item: T & Record<string, unknown>) => string | number);

  return (
    <Table
      data={mappedData}
      columns={mappedColumns}
      idKey={mappedIdKey}
      hasHover={hasHover}
    />
  );
}
