# Future Enhancements

## 1. Instructor Role
- Add `instructor` role between admin and user
- Instructors can create/edit/publish their own exams and questions
- Cannot manage users or access other instructors' exams
- Add `created_by` field to exams for ownership scoping

## 2. Student Groups
- Create student groups (e.g., "Batch 2026 - Section A")
- Instructors/admins can add/remove students from groups
- Tables: `student_groups`, `student_group_members`

## 3. Exam Assignment
- Assign published exams to specific groups or individual users
- Table: `exam_assignments` (exam_id, group_id, user_id)
- Students only see exams assigned to their group(s) or directly to them

## 4. Scoped Visibility
- User dashboard shows only assigned exams
- Instructors see only their own exams and group results
- Admin retains full visibility across all exams and groups

## 5. Question & Answer Randomization
- Shuffle question order per attempt so each student gets a different sequence
- Shuffle answer option order per question (update correctAnswerIndex accordingly)
- Store the shuffled mapping per attempt for accurate evaluation
- Configurable per exam (instructor can enable/disable)
