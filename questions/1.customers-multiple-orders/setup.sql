DROP TABLE IF EXISTS orders;

CREATE TABLE orders (
    id INTEGER,
    customer_id INTEGER,
    amount INTEGER
);

INSERT INTO orders VALUES
(1,1,100),(2,1,200),(3,1,150),(4,2,300),(5,2,100),(6,3,50);
