import React, { useState, MouseEvent, useMemo } from 'react';
import { Dataset } from 'types/dataset';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import { Box, Grid, IconButton, LinearProgress, LinearProgressProps, Menu, MenuItem, Skeleton, Typography } from '@mui/material';
import _ from 'lodash';
import styles from './DatasetlistCard.module.css';
import { theme } from 'theme';
import DraftStatusCheckboxes from './DraftStatusChecboxes';
import prettyBytes from 'pretty-bytes';

export interface DatasetlistCardProps {
    dataset: Dataset;
    draftDatasetConfigStatus: {
        isIngestionFilled: boolean;
        isProcessingFilled: boolean;
        isStorageFilled: boolean;
        progress: number;
        isConnectorFilled: boolean;
    };
    actions: (status: string) => Action[];
    onMenuAction: (
        event: React.MouseEvent<HTMLElement>,
        datasetId: string,
        actionType: string,
        datasetStatus: string,
    ) => void;
    metricsState?: MetricsState;
}

const INACTIVE_STATUSES = ['Retired', 'Purged'];

export type MetricsState = 'ready' | 'loading' | 'unavailable';

interface Action {
    label: string;
    icon: React.ElementType;
    type: string;
}

const DatasetlistCard: React.FC<DatasetlistCardProps> = ({
    dataset,
    draftDatasetConfigStatus,
    actions,
    onMenuAction,
    metricsState = 'ready',
}) => {
    const [menuAnchor, setMenuAnchor] = useState<null | HTMLElement>(null);
    const [selectedDataset, setSelectedDataset] = useState<string | null>(null);
    const datasetSize = dataset.metrics?.storage_size_bytes ?? null;
    const currentHealth = dataset.health ?? dataset.current_health;
    const isInactive = INACTIVE_STATUSES.includes(dataset.status);

    const eventCounts = {
        totalEvents: dataset.metrics?.total_events ?? null,
        totalEventsToday: dataset.metrics?.events_today ?? null,
        totalEventsYesterday: dataset.metrics?.events_yesterday ?? null,
        eventsFailedToday: dataset.metrics?.failed_today ?? null,
    };

    const renderMetric = (value: React.ReactNode) => {
        if (metricsState === 'loading') return <Skeleton variant="text" width={48} data-testid="metric-loading" />;
        if (metricsState === 'unavailable' || value === null || value === undefined) return '—';
        return value;
    };

    const handleMenuClick = (
        event: MouseEvent<HTMLElement>,
        datasetId: string,
    ) => {
        setMenuAnchor(event.currentTarget);
        setSelectedDataset(datasetId);
    };

    const handleMenuClose = () => {
        setMenuAnchor(null);
        setSelectedDataset(null);
    };

    const handleMenuAction = (actionType: string) => {
        if (selectedDataset) {
            onMenuAction(
                { currentTarget: menuAnchor } as MouseEvent<HTMLElement>,
                selectedDataset,
                actionType,
                dataset.status,
            );
            handleMenuClose();
        }
    };

    const olap_store_enabled = _.get(dataset, ["dataset_config", "indexing_config", "olap_store_enabled"])
    const filteredActions = useMemo(() => {
        const allActions = actions(
            (dataset.status && dataset.connector && dataset.tag) || ''
        );
        return olap_store_enabled ? allActions : _.filter(allActions, action => action.type !== "Rollup");
    }, [actions, dataset.status, dataset.connector, dataset.tag, olap_store_enabled]);

    const fieldsToDisplay = useMemo(() => ({
        name: 'Name',
        status: 'Status'
    }), []);

    const eventFields = useMemo(() => [
        { label: 'Total Events (Today)', value: eventCounts.totalEventsToday },
        { label: 'Total Events (Yesterday)', value: eventCounts.totalEventsYesterday },
        { label: 'Events Failed (Today)', value: eventCounts.eventsFailedToday }
    ], [eventCounts.totalEventsToday, eventCounts.totalEventsYesterday, eventCounts.eventsFailedToday]);

    const getStatusLabel = useMemo(() => {
        const statusMap = {
            Live: 'LIVE-Running',
            Draft: 'Draft',
            ReadyToPublish: 'Ready To Publish',
            Retired: 'Retired'
        };
        return (status: string) => statusMap[status as keyof typeof statusMap] || status;
    }, []);

    const LinearProgressWithLabel = useMemo(() => {
        const Component: React.FC<LinearProgressProps & { value: number }> = (props) => (
            <Box className={styles.progressRoot}>
                <Box className={styles.progressBar}>
                    <LinearProgress
                        variant="determinate"
                        {...props}
                        sx={{
                            backgroundColor: theme.palette.grey[200],
                            '& .MuiLinearProgress-bar': {
                                backgroundColor: theme.palette.secondary.main,
                            },
                        }}
                    />
                </Box>
                <Box>
                    <Typography
                        variant="h2"
                        sx={{
                            color: props.value > 50 ? theme.palette.secondary.main : theme.palette.common.black,
                        }}
                    >{`${Math.round(props.value)}%`}</Typography>
                </Box>
            </Box>
        );

        Component.displayName = "LinearProgressWithLabel";

        return Component;
    }, []);

    return (
        <Box
            key={`${dataset.dataset_id}-${dataset.status}`}
            className={isInactive ? styles.cardContainerRetired : styles.cardContainerActive}
        >
            {dataset?.status === 'Draft' || dataset?.status === 'ReadyToPublish' ?
                <>
                    <Grid container direction="row">
                        {Object.entries(fieldsToDisplay).map(([key, label]) => (
                            <Grid item xs={1.5} key={key} className={styles.gridItem}>
                                <Typography variant="captionMedium">
                                    {label}
                                </Typography>
                                {key === 'status' ? (
                                    <Typography variant="caption" sx={{ textAlign: 'start' }}>
                                        {getStatusLabel(String(dataset[key as keyof Dataset]))}
                                    </Typography>
                                ) : (
                                    <Typography variant="caption" sx={{ textAlign: 'start' }}>
                                        {dataset[key as keyof Dataset] !== undefined
                                            ? String(dataset[key as keyof Dataset])
                                            : 'N/A'}
                                    </Typography>
                                )}
                            </Grid>
                        ))}
                        <Grid item xs={5.1} className={styles.draftStatusContainer}>
                            <Box className={styles.draftStatusGroup}>
                                <DraftStatusCheckboxes statusConfig={draftDatasetConfigStatus} dataset={dataset} />
                            </Box>
                        </Grid>
                        <Grid item xs={3.9} className={styles.completionContainer}>
                            <Typography variant="captionMedium">
                                Completion % -
                            </Typography>
                            <LinearProgressWithLabel value={draftDatasetConfigStatus.progress} />
                        </Grid>
                    </Grid>
                </>
                :
                <Grid container direction="row">
                    {Object.entries(fieldsToDisplay).map(([key, label]) => (
                        <Grid item xs={1.5} key={key} className={styles.statusGridItem}>
                            <Typography variant="captionMedium">
                                {label}
                            </Typography>
                            {key === 'status' ? (
                                <Typography variant="caption">
                                    {getStatusLabel(String(dataset[key as keyof Dataset]))}
                                </Typography>
                            ) : (
                                <Typography variant="caption" sx={{ textAlign: 'start' }}>
                                    {dataset[key as keyof Dataset] !== undefined
                                        ? String(dataset[key as keyof Dataset])
                                        : 'N/A'}
                                </Typography>
                            )}
                        </Grid>
                    ))}
                    {isInactive && (
                        <>
                            <Grid item xs={1} className={styles.gridItem}>
                                <Typography variant="captionMedium">
                                    Volume
                                </Typography>
                                <Typography variant="caption">
                                    {renderMetric(eventCounts.totalEvents)}
                                </Typography>
                            </Grid>
                            <Grid item xs={1} className={styles.gridItemNoBorder}>
                                <Typography variant="captionMedium">
                                    Size
                                </Typography>
                                <Typography variant="caption">
                                    {renderMetric(datasetSize === null ? null : prettyBytes(datasetSize))}
                                </Typography>
                            </Grid>
                        </>
                    )}
                    {!isInactive && (
                        <>
                            <Grid item xs={1.5} className={styles.gridItem}>
                                <Typography variant="captionMedium">
                                    Current Health
                                </Typography>
                                {metricsState === 'loading' ? (
                                    <Typography variant="caption"><Skeleton variant="text" width={56} data-testid="health-loading" /></Typography>
                                ) : !currentHealth ? (
                                    <Typography variant="caption">—</Typography>
                                ) : (
                                    <Typography
                                        variant="caption"
                                        sx={{
                                            color: currentHealth.toLowerCase() === 'healthy'
                                                ? theme.palette.success.main
                                                : theme.palette.error.main
                                        }}
                                    >
                                        {currentHealth}
                                    </Typography>
                                )}
                            </Grid>
                            {eventFields.map((field, index) => (
                                <Grid item xs={1.8} key={index} className={styles.gridItem}>
                                    <Typography variant="captionMedium">{field.label}</Typography>
                                    <Typography variant="caption">
                                        {renderMetric(field.value)}
                                    </Typography>
                                </Grid>
                            ))}
                            <Grid item xs={1.1} className={styles.gridItem}>
                                <Typography variant="captionMedium">
                                    Volume
                                </Typography>
                                <Typography variant="caption">
                                    {renderMetric(eventCounts.totalEvents)}
                                </Typography>
                            </Grid>
                            <Grid item xs={1} className={styles.gridItemNoBorder}>
                                <Typography variant="captionMedium">
                                    Size
                                </Typography>
                                <Typography variant="caption">
                                    {renderMetric(datasetSize === null ? null : prettyBytes(datasetSize))}
                                </Typography>
                            </Grid>
                        </>
                    )}
                </Grid>
            }
            <Box className={styles.menu}>
                <Box>
                    <IconButton
                        aria-controls="simple-menu"
                        aria-haspopup="true"
                        onClick={(event) => {
                            handleMenuClick(event, dataset.dataset_id);
                        }}
                    >
                        <MoreVertIcon color="primary" />
                    </IconButton>
                    <Menu
                        id="simple-menu"
                        anchorEl={menuAnchor}
                        keepMounted
                        open={Boolean(menuAnchor)}
                        onClose={handleMenuClose}
                    >
                        {filteredActions.map((action) => (
                            <MenuItem
                                className={styles.menuItem}
                                key={action.type}
                                onClick={() => {
                                    handleMenuAction(action.type);
                                }}
                            >
                                <action.icon
                                    fontSize="small"
                                    color="primary"
                                    className={styles.menuIcons}
                                />
                                <Typography variant="bodyBold">
                                    {action.label}
                                </Typography>
                            </MenuItem>
                        ))}
                    </Menu>
                </Box>
            </Box>
        </Box>
    );
}

export default React.memo(DatasetlistCard);