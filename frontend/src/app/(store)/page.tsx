import { fetchServerCatalog, SITE_URL } from '@/lib/api';
import { Product } from '@/components/ProductCard';
import { StoreHomeClient } from '@/components/StoreHomeClient';

export const revalidate = 60;

export default async function StorePage() {
  const products = await fetchServerCatalog<Product>();

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        name: 'SubPasal',
        url: SITE_URL,
        logo: `${SITE_URL}/images/logo.png`,
      },
      {
        '@type': 'WebSite',
        name: 'SubPasal',
        alternateName: ['SubPasal Nepal', 'Sub Pasal'],
        url: SITE_URL,
      },
      {
        '@type': 'ItemList',
        name: 'SubPasal Digital Subscriptions in Nepal',
        numberOfItems: products.length,
        itemListElement: products.map((product, index) => {
          const minPaisa = product.plans.length
            ? Math.min(...product.plans.map((p) => p.pricePaisa))
            : null;
          return {
            '@type': 'ListItem',
            position: index + 1,
            item: {
              '@type': 'Product',
              name: product.name,
              description:
                product.description ||
                `${product.name} subscription in Nepal on SubPasal.`,
              ...(product.imageUrl
                ? {
                    image: product.imageUrl.startsWith('http')
                      ? product.imageUrl
                      : `${SITE_URL}${product.imageUrl}`,
                  }
                : {}),
              ...(minPaisa !== null
                ? {
                    offers: {
                      '@type': 'Offer',
                      priceCurrency: 'NPR',
                      price: Math.round(minPaisa / 100),
                      availability: 'https://schema.org/InStock',
                      url: `${SITE_URL}/products`,
                    },
                  }
                : {}),
            },
          };
        }),
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
        }}
      />
      <StoreHomeClient initialProducts={products} />
    </>
  );
}
