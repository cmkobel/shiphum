// Numbers as they are written in Danish: decimal comma and a real minus sign.

export const number = (x, digits = 0) => (+x.toFixed(digits) || 0).toFixed(digits).replace('.', ',').replace('-', '−');
