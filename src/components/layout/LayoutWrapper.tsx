'use client';

import { usePathname } from 'next/navigation';
import Navbar from './Navbar';
import Footer from './Footer';

export default function LayoutWrapper({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isAdminPage = pathname.startsWith('/admin');
  const isStandalonePage = pathname === '/card' || pathname.startsWith('/card/');
  const isSentinelHub = pathname === '/sentinel' || pathname.startsWith('/sentinel/');

  return (
    <>
      {!isAdminPage && !isStandalonePage && !isSentinelHub && <Navbar />}
      {children}
      {!isAdminPage && !isStandalonePage && !isSentinelHub && <Footer />}
    </>
  );
} 