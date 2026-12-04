import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { sitesApi } from '../../../api/apiservice';
import { PageContainer, PageHeader, Button } from '../../../components/ui';
import SiteLabourEntryTab from '../components/SiteLabourEntryTab';

export default function SiteDashboardPage() {
  const { siteId } = useParams();
  const [site, setSite] = useState(null);

  useEffect(() => {
    sitesApi.get(siteId).then((res) => setSite(res.data.site));
  }, [siteId]);

  return (
    <PageContainer>
      <PageHeader
        title={site ? site.site_name : 'Site Labour'}
        subtitle={site ? `${site.site_code} · ${site.project_name || ''}${site.city ? ` · ${site.city}` : ''}` : ''}
        breadcrumbs={[
          { label: 'Dashboard', to: '/' },
          { label: 'Site Directory', to: '/sites' },
          { label: site?.site_code || `#${siteId}` },
        ]}
        actions={
          <Link to="/sites">
            <Button variant="secondary" size="sm">
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Sites
            </Button>
          </Link>
        }
      />

      <SiteLabourEntryTab siteId={siteId} />
    </PageContainer>
  );
}
