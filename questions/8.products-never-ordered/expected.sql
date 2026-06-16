SELECT id AS product_id
FROM products
WHERE id NOT IN (SELECT product_id FROM orders)
ORDER BY product_id;
