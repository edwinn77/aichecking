export interface Product {
  id: string;
  title: string;
  price: number;
  category: string;
  condition: string;
  image: string;
  seller: {
    name: string;
    rating: number;
    reviews: number;
    avatar: string;
    location: string;
    joined: string;
    responseTime: string;
  };
  description: string;
  dimensions?: string;
  co2Saved?: string;
  verified?: boolean;
}

export interface ActivityItem {
  id: string;
  type: 'pickup' | 'marketplace' | 'purchase';
  status: 'requested' | 'scheduled' | 'in-progress' | 'completed' | 'listed' | 'processing' | 'sold' | 'on-way' | 'awaiting' | 'delivered';
  title: string;
  date: string;

  timeSlot?: string;
  estimatedWeight?: number;
  verifiedWeight?: number;
  payout?: number;
  driverName?: string;
  driverPhone?: string;
  pickupItems?: { category: string; weight: number; description: string }[];

  price?: number;
  category?: string;
  description?: string;
  seller?: string;
  sellerTrustScore?: number;
  image?: string;

  weight?: string;
  pickupType?: string;
  eta?: string;
  impact?: string;
}
