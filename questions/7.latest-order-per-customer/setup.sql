DROP TABLE IF EXISTS orders;

CREATE TABLE orders (
    id INTEGER,
    customer_id INTEGER
);

INSERT INTO orders VALUES
(1,1),(2,1),(3,2),(4,2),(5,2);
