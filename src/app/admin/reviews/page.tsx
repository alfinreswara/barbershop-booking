'use client';

import { Navbar } from '@/components/Navbar';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { ArrowLeft, Star, Eye, EyeOff } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '@/lib/api-client';
import type { ReviewWithCustomer } from '@/types/api';
import { toast } from 'sonner';
import Link from 'next/link';
import { format } from 'date-fns';
import { id as localeId } from 'date-fns/locale';

export default function AdminReviewsPage() {
  const [reviews, setReviews] = useState<ReviewWithCustomer[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchReviews = useCallback(async () => {
    const res = await apiFetch<ReviewWithCustomer[]>('/api/reviews');
    if (res.data) setReviews(res.data);
    setLoading(false);
  }, []);

  useEffect(() => {
    void (async () => {
      await fetchReviews();
    })();
  }, [fetchReviews]);

  const toggleVisibility = async (id: string, isVisible: boolean) => {
    const res = await apiFetch(`/api/reviews/${id}/visibility`, {
      method: 'PATCH',
      body: JSON.stringify({ is_visible: !isVisible }),
    });
    if (res.success) {
      toast.success(isVisible ? 'Review disembunyikan' : 'Review ditampilkan');
      fetchReviews();
    } else {
      toast.error('Gagal mengubah visibility');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-muted/30">
      <Navbar />
      <div className="container mx-auto px-4 py-8 flex-1 max-w-4xl">
        <div className="flex items-center gap-3 mb-6">
          <Button asChild variant="ghost" size="icon">
            <Link href="/admin"><ArrowLeft className="h-5 w-5" /></Link>
          </Button>
          <h1 className="text-2xl font-bold">Kelola Ulasan</h1>
        </div>

        <div className="space-y-4">
          {reviews.map((review) => (
            <Card key={review.id}>
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-3">
                    <Avatar className="h-10 w-10">
                      <AvatarFallback className="bg-amber-100 text-amber-800 text-sm">
                        {review.users?.full_name?.[0] || '?'}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-medium">{review.users?.full_name || 'Anonim'}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <div className="flex text-amber-400">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <Star key={i} className={`h-3.5 w-3.5 ${i < review.rating ? 'fill-current' : 'text-gray-200'}`} />
                          ))}
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {format(new Date(review.created_at), 'dd MMM yyyy', { locale: localeId })}
                        </span>
                      </div>
                      <p className="text-sm mt-2">{review.comment || '-'}</p>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className={review.is_visible ? '' : 'text-red-500'}
                    onClick={() => toggleVisibility(review.id, review.is_visible)}
                  >
                    {review.is_visible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
          {!loading && reviews.length === 0 && (
            <div className="text-center py-12 text-muted-foreground">Belum ada ulasan</div>
          )}
        </div>
      </div>
    </div>
  );
}
