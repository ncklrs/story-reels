import { retryWithBackoff, VideoGenerationError, VideoErrorCode } from './errors';

/**
 * Shopify Admin API Integration
 *
 * Provides type-safe GraphQL client for Shopify Admin API
 * Follows existing patterns from sora.ts and veo.ts
 */

const API_TIMEOUT_MS = 60000;
const MAX_RETRIES = 3;
const BASE_DELAY = 1000;

// Rate limiting: Shopify standard stores allow 2 requests/second
const RATE_LIMIT_DELAY = 500; // 500ms between requests = 2 req/sec

export interface ShopifyProduct {
  id: string;
  title: string;
  description?: string;
  vendor?: string;
  productType?: string;
  tags: string[];
  status: 'ACTIVE' | 'DRAFT' | 'ARCHIVED';
  price: string;
  compareAtPrice?: string;
  currency: string;
  inventoryCount: number;
  images: Array<{
    id: string;
    url: string;
    altText?: string;
    width: number;
    height: number;
    position: number;
  }>;
  videos: Array<{
    id: string;
    url: string;
    mimeType: string;
  }>;
  handle: string;
  metafields: Array<{
    key: string;
    value: string;
    namespace: string;
  }>;
}

export interface ShopifyProductsResponse {
  products: ShopifyProduct[];
  pageInfo: {
    hasNextPage: boolean;
    hasPreviousPage: boolean;
    endCursor?: string;
    startCursor?: string;
  };
}

export interface ShopifyShopInfo {
  name: string;
  domain: string;
  email: string;
  currency: string;
  moneyFormat: string;
}

export class ShopifyClient {
  private shopDomain: string;
  private accessToken: string;
  private lastRequestTime: number = 0;

  constructor(shopDomain: string, accessToken: string) {
    this.shopDomain = shopDomain;
    this.accessToken = accessToken;
  }

  /**
   * Rate limiting: ensure we don't exceed 2 requests/second
   */
  private async enforceRateLimit(): Promise<void> {
    const now = Date.now();
    const timeSinceLastRequest = now - this.lastRequestTime;

    if (timeSinceLastRequest < RATE_LIMIT_DELAY) {
      const waitTime = RATE_LIMIT_DELAY - timeSinceLastRequest;
      await new Promise(resolve => setTimeout(resolve, waitTime));
    }

    this.lastRequestTime = Date.now();
  }

  /**
   * Execute GraphQL query with retry and rate limiting
   */
  private async graphql<T>(query: string, variables?: Record<string, any>): Promise<T> {
    await this.enforceRateLimit();

    return retryWithBackoff(
      async () => {
        const response = await fetch(
          `https://${this.shopDomain}/admin/api/2024-01/graphql.json`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Shopify-Access-Token': this.accessToken,
            },
            body: JSON.stringify({ query, variables }),
            signal: AbortSignal.timeout(API_TIMEOUT_MS),
          }
        );

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          throw this.handleShopifyError(response.status, errorData);
        }

        const data = await response.json();

        if (data.errors) {
          throw this.handleShopifyError(400, { errors: data.errors });
        }

        return data.data as T;
      },
      {
        maxRetries: MAX_RETRIES,
        baseDelay: BASE_DELAY,
        onRetry: (error, retryCount) => {
          console.warn(`[Shopify] Retry attempt ${retryCount + 1} after error:`, error.message);
        },
      }
    );
  }

  /**
   * Get paginated products from Shopify
   */
  async getProducts(cursor?: string, limit: number = 50): Promise<ShopifyProductsResponse> {
    const query = `
      query GetProducts($limit: Int!, $cursor: String) {
        products(first: $limit, after: $cursor) {
          edges {
            node {
              id
              title
              description
              vendor
              productType
              tags
              status
              handle
              variants(first: 1) {
                edges {
                  node {
                    price
                    compareAtPrice
                    inventoryQuantity
                  }
                }
              }
              images(first: 10) {
                edges {
                  node {
                    id
                    url
                    altText
                    width
                    height
                  }
                }
              }
              media(first: 10) {
                edges {
                  node {
                    ... on Video {
                      id
                      sources {
                        url
                        mimeType
                      }
                    }
                  }
                }
              }
              metafields(first: 20) {
                edges {
                  node {
                    key
                    value
                    namespace
                  }
                }
              }
            }
          }
          pageInfo {
            hasNextPage
            hasPreviousPage
            endCursor
            startCursor
          }
        }
      }
    `;

    const data = await this.graphql<any>(query, { limit, cursor });

    const products: ShopifyProduct[] = data.products.edges.map((edge: any, index: number) => {
      const node = edge.node;
      const variant = node.variants.edges[0]?.node;

      return {
        id: node.id.replace('gid://shopify/Product/', ''),
        title: node.title,
        description: node.description,
        vendor: node.vendor,
        productType: node.productType,
        tags: node.tags,
        status: node.status,
        price: variant?.price || '0.00',
        compareAtPrice: variant?.compareAtPrice,
        currency: 'USD', // Will be set from shop info
        inventoryCount: variant?.inventoryQuantity || 0,
        images: node.images.edges.map((imgEdge: any, imgIndex: number) => ({
          id: imgEdge.node.id,
          url: imgEdge.node.url,
          altText: imgEdge.node.altText,
          width: imgEdge.node.width,
          height: imgEdge.node.height,
          position: imgIndex,
        })),
        videos: node.media.edges
          .filter((mediaEdge: any) => mediaEdge.node.__typename === 'Video')
          .map((mediaEdge: any) => ({
            id: mediaEdge.node.id,
            url: mediaEdge.node.sources[0]?.url,
            mimeType: mediaEdge.node.sources[0]?.mimeType,
          })),
        handle: node.handle,
        metafields: node.metafields.edges.map((mfEdge: any) => ({
          key: mfEdge.node.key,
          value: mfEdge.node.value,
          namespace: mfEdge.node.namespace,
        })),
      };
    });

    return {
      products,
      pageInfo: data.products.pageInfo,
    };
  }

  /**
   * Get a single product by ID
   */
  async getProductById(id: string): Promise<ShopifyProduct> {
    const query = `
      query GetProduct($id: ID!) {
        product(id: $id) {
          id
          title
          description
          vendor
          productType
          tags
          status
          handle
          variants(first: 100) {
            edges {
              node {
                id
                title
                price
                compareAtPrice
                inventoryQuantity
                sku
              }
            }
          }
          images(first: 20) {
            edges {
              node {
                id
                url
                altText
                width
                height
              }
            }
          }
          media(first: 20) {
            edges {
              node {
                ... on Video {
                  id
                  sources {
                    url
                    mimeType
                  }
                }
              }
            }
          }
          metafields(first: 50) {
            edges {
              node {
                key
                value
                namespace
              }
            }
          }
        }
      }
    `;

    const productId = id.startsWith('gid://shopify/Product/') ? id : `gid://shopify/Product/${id}`;
    const data = await this.graphql<any>(query, { id: productId });

    if (!data.product) {
      throw new VideoGenerationError(
        `Product ${id} not found`,
        VideoErrorCode.JOB_NOT_FOUND,
        { retryable: false }
      );
    }

    const node = data.product;
    const variant = node.variants.edges[0]?.node;

    return {
      id: node.id.replace('gid://shopify/Product/', ''),
      title: node.title,
      description: node.description,
      vendor: node.vendor,
      productType: node.productType,
      tags: node.tags,
      status: node.status,
      price: variant?.price || '0.00',
      compareAtPrice: variant?.compareAtPrice,
      currency: 'USD',
      inventoryCount: variant?.inventoryQuantity || 0,
      images: node.images.edges.map((imgEdge: any, imgIndex: number) => ({
        id: imgEdge.node.id,
        url: imgEdge.node.url,
        altText: imgEdge.node.altText,
        width: imgEdge.node.width,
        height: imgEdge.node.height,
        position: imgIndex,
      })),
      videos: node.media.edges
        .filter((mediaEdge: any) => mediaEdge.node.__typename === 'Video')
        .map((mediaEdge: any) => ({
          id: mediaEdge.node.id,
          url: mediaEdge.node.sources[0]?.url,
          mimeType: mediaEdge.node.sources[0]?.mimeType,
        })),
      handle: node.handle,
      metafields: node.metafields.edges.map((mfEdge: any) => ({
        key: mfEdge.node.key,
        value: mfEdge.node.value,
        namespace: mfEdge.node.namespace,
      })),
    };
  }

  /**
   * Get product images by product ID
   */
  async getProductImages(productId: string): Promise<Array<{
    id: string;
    url: string;
    altText?: string;
    width: number;
    height: number;
    position: number;
  }>> {
    const product = await this.getProductById(productId);
    return product.images;
  }

  /**
   * Get shop information
   */
  async getShopInfo(): Promise<ShopifyShopInfo> {
    const query = `
      query GetShop {
        shop {
          name
          primaryDomain {
            host
          }
          email
          currencyCode
          moneyFormat
        }
      }
    `;

    const data = await this.graphql<any>(query);

    return {
      name: data.shop.name,
      domain: data.shop.primaryDomain.host,
      email: data.shop.email,
      currency: data.shop.currencyCode,
      moneyFormat: data.shop.moneyFormat,
    };
  }

  /**
   * Revoke access token (for disconnect)
   */
  async revokeAccess(): Promise<void> {
    // Note: Shopify doesn't have a direct token revocation endpoint
    // The merchant must uninstall the app from their admin
    // We'll just verify the token is still valid
    try {
      await this.getShopInfo();
    } catch (error) {
      // Token is already invalid or store is inaccessible
      console.log('[Shopify] Token appears to be already revoked or invalid');
    }
  }

  /**
   * Create a usage-based billing subscription
   * @param planName - Name of the plan (e.g., "Video Renders")
   * @param pricePerRender - Price per video render in dollars
   * @param cappedAmount - Optional monthly cap in dollars
   * @returns Confirmation URL for merchant to approve
   */
  async createUsageSubscription(
    planName: string,
    pricePerRender: number,
    cappedAmount?: number
  ): Promise<{ confirmationUrl: string; subscriptionId: string }> {
    const mutation = `
      mutation CreateUsageSubscription($name: String!, $lineItems: [AppSubscriptionLineItemInput!]!, $returnUrl: URL!) {
        appSubscriptionCreate(
          name: $name
          lineItems: $lineItems
          returnUrl: $returnUrl
        ) {
          appSubscription {
            id
          }
          confirmationUrl
          userErrors {
            field
            message
          }
        }
      }
    `;

    const lineItems = [
      {
        plan: {
          appUsagePricingDetails: {
            cappedAmount: cappedAmount ? { amount: cappedAmount, currencyCode: 'USD' } : undefined,
            terms: `$${pricePerRender} per video render${cappedAmount ? ` (up to $${cappedAmount}/month)` : ''}`,
          },
        },
      },
    ];

    const data = await this.graphql<any>(mutation, {
      name: planName,
      lineItems,
      returnUrl: `${process.env.NEXT_PUBLIC_APP_URL}/api/shopify/billing/callback`,
    });

    if (data.appSubscriptionCreate.userErrors.length > 0) {
      throw new VideoGenerationError(
        `Failed to create subscription: ${data.appSubscriptionCreate.userErrors[0].message}`,
        VideoErrorCode.INVALID_REQUEST,
        { retryable: false }
      );
    }

    return {
      confirmationUrl: data.appSubscriptionCreate.confirmationUrl,
      subscriptionId: data.appSubscriptionCreate.appSubscription.id,
    };
  }

  /**
   * Record a usage charge for a rendered video
   * @param subscriptionLineItemId - ID of the subscription line item
   * @param amount - Amount to charge in dollars
   * @param description - Description of the charge
   */
  async createUsageCharge(
    subscriptionLineItemId: string,
    amount: number,
    description: string
  ): Promise<{ usageChargeId: string }> {
    const mutation = `
      mutation CreateUsageCharge($subscriptionLineItemId: ID!, $price: MoneyInput!, $description: String!) {
        appUsageRecordCreate(
          subscriptionLineItemId: $subscriptionLineItemId
          price: $price
          description: $description
        ) {
          appUsageRecord {
            id
          }
          userErrors {
            field
            message
          }
        }
      }
    `;

    const data = await this.graphql<any>(mutation, {
      subscriptionLineItemId,
      price: {
        amount,
        currencyCode: 'USD',
      },
      description,
    });

    if (data.appUsageRecordCreate.userErrors.length > 0) {
      throw new VideoGenerationError(
        `Failed to create usage charge: ${data.appUsageRecordCreate.userErrors[0].message}`,
        VideoErrorCode.INVALID_REQUEST,
        { retryable: false }
      );
    }

    return {
      usageChargeId: data.appUsageRecordCreate.appUsageRecord.id,
    };
  }

  /**
   * Get current subscription status
   */
  async getActiveSubscription(): Promise<{
    id: string;
    name: string;
    status: string;
    currentUsage: number;
    cappedAmount?: number;
  } | null> {
    const query = `
      query GetActiveSubscription {
        currentAppInstallation {
          activeSubscriptions {
            id
            name
            status
            lineItems {
              id
              plan {
                pricingDetails {
                  ... on AppUsagePricing {
                    cappedAmount {
                      amount
                    }
                    balanceUsed {
                      amount
                    }
                  }
                }
              }
            }
          }
        }
      }
    `;

    const data = await this.graphql<any>(query);

    const subscriptions = data.currentAppInstallation?.activeSubscriptions || [];
    if (subscriptions.length === 0) {
      return null;
    }

    const subscription = subscriptions[0];
    const lineItem = subscription.lineItems[0];
    const pricingDetails = lineItem?.plan?.pricingDetails;

    return {
      id: subscription.id,
      name: subscription.name,
      status: subscription.status,
      currentUsage: parseFloat(pricingDetails?.balanceUsed?.amount || '0'),
      cappedAmount: pricingDetails?.cappedAmount ? parseFloat(pricingDetails.cappedAmount.amount) : undefined,
    };
  }

  /**
   * Cancel active subscription
   */
  async cancelSubscription(subscriptionId: string): Promise<void> {
    const mutation = `
      mutation CancelSubscription($id: ID!) {
        appSubscriptionCancel(id: $id) {
          appSubscription {
            id
            status
          }
          userErrors {
            field
            message
          }
        }
      }
    `;

    const data = await this.graphql<any>(mutation, { id: subscriptionId });

    if (data.appSubscriptionCancel.userErrors.length > 0) {
      throw new VideoGenerationError(
        `Failed to cancel subscription: ${data.appSubscriptionCancel.userErrors[0].message}`,
        VideoErrorCode.INVALID_REQUEST,
        { retryable: false }
      );
    }
  }

  /**
   * Handle Shopify API errors
   */
  private handleShopifyError(status: number, errorData: any): VideoGenerationError {
    const message = errorData?.errors?.[0]?.message || errorData?.error?.message || 'Unknown error';

    if (status === 401) {
      return new VideoGenerationError(
        'Invalid Shopify access token',
        VideoErrorCode.INVALID_API_KEY,
        { retryable: false, statusCode: 401 }
      );
    }

    if (status === 403) {
      return new VideoGenerationError(
        'Access denied. Check your app permissions and scopes.',
        VideoErrorCode.INVALID_CREDENTIALS,
        { retryable: false, statusCode: 403 }
      );
    }

    if (status === 429) {
      return new VideoGenerationError(
        'Rate limit exceeded. Please try again later.',
        VideoErrorCode.RATE_LIMIT_EXCEEDED,
        { retryable: true, statusCode: 429 }
      );
    }

    if (status === 404) {
      return new VideoGenerationError(
        'Resource not found',
        VideoErrorCode.JOB_NOT_FOUND,
        { retryable: false, statusCode: 404 }
      );
    }

    if (status >= 500) {
      return new VideoGenerationError(
        `Shopify service error: ${message}`,
        VideoErrorCode.SERVICE_UNAVAILABLE,
        { retryable: true, statusCode: status }
      );
    }

    return new VideoGenerationError(
      `Shopify API error: ${message}`,
      VideoErrorCode.INVALID_REQUEST,
      { retryable: false, statusCode: status }
    );
  }
}

/**
 * Exchange OAuth authorization code for access token
 */
export async function exchangeCodeForToken(
  shopDomain: string,
  code: string,
  clientId: string,
  clientSecret: string
): Promise<{ accessToken: string; scope: string }> {
  const response = await fetch(`https://${shopDomain}/admin/oauth/access_token`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      client_id: clientId,
      client_secret: clientSecret,
      code,
    }),
    signal: AbortSignal.timeout(API_TIMEOUT_MS),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(`Failed to exchange code for token: ${errorData.error_description || response.statusText}`);
  }

  const data = await response.json();

  return {
    accessToken: data.access_token,
    scope: data.scope,
  };
}

/**
 * Validate Shopify access token
 */
export async function validateShopifyToken(
  shopDomain: string,
  accessToken: string
): Promise<boolean> {
  try {
    const client = new ShopifyClient(shopDomain, accessToken);
    await client.getShopInfo();
    return true;
  } catch (error) {
    console.error('[Shopify] Token validation failed:', error);
    return false;
  }
}
