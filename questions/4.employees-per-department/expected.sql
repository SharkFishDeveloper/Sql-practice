SELECT department, COUNT(*) AS total
FROM employees
GROUP BY department
ORDER BY department;
