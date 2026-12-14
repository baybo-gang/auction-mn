export function getProductImages(product) {
  if (!product) {
    return [];
  }

  const gallery = Array.isArray(product.images) ? product.images.filter(Boolean) : [];

  if (gallery.length > 0) {
    
    return gallery.slice(0, 5);
  }

  if (product.imageUrl) {
    return [product.imageUrl];
  }

  return [];
}

export function getProductCoverImage(product) {
  return getProductImages(product)[0] || null;
}
