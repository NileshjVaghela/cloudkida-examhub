export interface ExamGroup {
  id: string;
  name: string;
  description: string | null;
  parentId: string | null;
  createdAt: Date;
  updatedAt: Date;
  children?: ExamGroup[];
  examCount?: number;
}

export interface CreateExamGroupDTO {
  name: string;
  description?: string;
  parentId?: string;
}

export interface UpdateExamGroupDTO {
  name?: string;
  description?: string;
  parentId?: string | null;
}
