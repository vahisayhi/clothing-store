const vnd = new Intl.NumberFormat('vi-VN');

// 199000 -> "199.000 ₫"  (the API sends prices as plain numbers)
export const formatPrice = (value) => `${vnd.format(Number(value) || 0)} ₫`;