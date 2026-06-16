# SQL Question Generator Template

When creating a new SQL practice question, create a folder named `1.question`.
Name of question should be small and descriptive.


Example:

```
1.Income-lessthan-50000/
├── question.md
├── setup.sql
├── expected.sql
└── solution.sql
```

## question.md

Contains:

* Problem statement
* Expected output columns
* Difficulty (Easy/Medium/Hard)

Example:

```md
# Find High Salary Employees

Difficulty: Easy

Find all employees earning more than 50000.

Return columns:
- id
- name
```

---

## setup.sql

Must contain:

1. DROP TABLE IF EXISTS statements
2. CREATE TABLE statements
3. INSERT sample data

Example:

```sql
DROP TABLE IF EXISTS employees;

CREATE TABLE employees (
    id INTEGER,
    name TEXT,
    salary INTEGER
);

INSERT INTO employees VALUES
(1,'John',40000),
(2,'Sarah',70000),
(3,'Mike',60000);
```

---

## expected.sql

Contains the official solution query.

Example:

```sql
SELECT id, name
FROM employees
WHERE salary > 50000
ORDER BY id;
```

---

## solution.sql

Contains a placeholder for the student.

Example:

```sql
-- Write your solution here
```

---

## Rules

1. Every question must be self-contained.
2. Data should be realistic.
3. Include enough rows to properly test the query.
4. Use ORDER BY in expected.sql whenever output ordering matters.
5. Give good practice questions around 10, all medium level questions.
6. Keep setup.sql executable in SQLite.
7. Do not generate answers inside question.md.
8. Always create all four files.
9. Give structure of table in side question so it is clear for the user.

When I ask:

"Create 10 SQL questions"

Generate:

```
<1.questionname>/
<2.questionname>/
<3.questionname>/
...
<10.questionname>/
```

with all required files populated.
