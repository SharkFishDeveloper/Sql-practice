-- Write your solution here
select customer_id,count(*) as order_count from orders group by customer_id having count(*) > 2

-- Find customers who have placed more than 2 orders.

-- Table: orders
-- - id INTEGER
-- - customer_id INTEGER
-- - amount INTEGER

-- Return columns:
-- - customer_id
-- - order_count
