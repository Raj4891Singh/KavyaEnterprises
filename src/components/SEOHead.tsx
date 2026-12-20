import { useEffect } from 'react';
import { Product } from '../types';

interface SEOHeadProps {
  title: string;
  description: string;
  product?: Product | null;
}

export function SEOHead({ title, description, product }: SEOHeadProps) {
  useEffect(() => {
    document.title = title;
    const descEl = document.querySelector('meta[name="description"]');
    if (descEl) descEl.setAttribute('content', description);

    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute('content', title);

    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) ogDesc.setAttribute('content', description);

    const existingScript = document.getElementById('product-json-ld');
    if (existingScript) existingScript.remove();

    if (product) {
      const script = document.createElement('script');
      script.id = 'product-json-ld';
      script.type = 'application/ld+json';
      script.text = JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: product.name,
        sku: product.sku,
        category: product.categoryName,
        description: product.description,
        brand: {
          '@type': 'Brand',
          name: 'Kavya Enterprises',
        },
        availability:
          product.availabilityStatus === 'out_of_stock'
            ? 'https://schema.org/OutOfStock'
            : 'https://schema.org/InStock',
      });
      document.head.appendChild(script);
    }
  }, [title, description, product]);

  return null;
}
