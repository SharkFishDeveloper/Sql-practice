DROP TABLE IF EXISTS customers;
DROP TABLE IF EXISTS orders;

CREATE TABLE customers (id INTEGER);
CREATE TABLE orders (customer_id INTEGER);

INSERT INTO customers VALUES (1),(2),(3);
INSERT INTO orders VALUES (1),(1);
