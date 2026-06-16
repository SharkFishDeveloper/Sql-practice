SELECT customer_id, MAX(id) AS latest_order_id
FROM orders
GROUP BY customer_id
ORDER BY customer_id;
